import { Router, type IRouter } from "express";
import { and, desc, eq, or, sql } from "drizzle-orm";
import { db, messagesTable, participantsTable, sessionsTable } from "@workspace/db";

const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*";

function generateKey(): string {
  let key = "";
  for (let i = 0; i < 16; i++) {
    key += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return key;
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

function formatSession(session: typeof sessionsTable.$inferSelect, displayName?: string | null) {
  return {
    id: session.id,
    key: session.key,
    createdByDevice: session.createdByDevice,
    expiresAt: session.expiresAt,
    createdAt: session.createdAt.toISOString(),
    displayName: displayName ?? null,
  };
}

const router: IRouter = Router();

router.get("/sessions", async (req, res): Promise<void> => {
  const deviceId = Array.isArray(req.query.deviceId)
    ? req.query.deviceId[0]
    : (req.query.deviceId as string | undefined);

  if (!deviceId) {
    res.status(400).json({ error: "deviceId query param is required" });
    return;
  }

  const now = Date.now();

  const participatedSessions = await db
    .select({
      session: sessionsTable,
      participant: participantsTable,
    })
    .from(participantsTable)
    .innerJoin(sessionsTable, eq(participantsTable.sessionId, sessionsTable.id))
    .where(
      and(
        eq(participantsTable.deviceId, deviceId),
        sql`${sessionsTable.expiresAt} > ${now}`,
      ),
    )
    .orderBy(desc(sessionsTable.createdAt));

  const sessionIds = participatedSessions.map((r) => r.session.id);

  const lastMessages: Record<string, { content: string; createdAt: string }> = {};

  if (sessionIds.length > 0) {
    for (const sessionId of sessionIds) {
      const [msg] = await db
        .select()
        .from(messagesTable)
        .where(eq(messagesTable.sessionId, sessionId))
        .orderBy(desc(messagesTable.createdAt))
        .limit(1);
      if (msg) {
        lastMessages[sessionId] = {
          content: msg.content,
          createdAt: msg.createdAt.toISOString(),
        };
      }
    }
  }

  const result = participatedSessions.map(({ session, participant }) => ({
    id: session.id,
    key: session.key,
    createdByDevice: session.createdByDevice,
    expiresAt: session.expiresAt,
    createdAt: session.createdAt.toISOString(),
    displayName: participant.displayName,
    lastMessage: lastMessages[session.id]?.content ?? null,
    lastMessageAt: lastMessages[session.id]?.createdAt ?? null,
  }));

  res.json(result);
});

router.post("/sessions", async (req, res): Promise<void> => {
  const { deviceId, expiresInMs, displayName } = req.body as {
    deviceId?: string;
    expiresInMs?: number;
    displayName?: string;
  };

  if (!deviceId || !expiresInMs || !displayName) {
    res.status(400).json({ error: "deviceId, expiresInMs, and displayName are required" });
    return;
  }

  const key = generateKey();
  const id = generateId();
  const expiresAt = Date.now() + expiresInMs;

  const [session] = await db
    .insert(sessionsTable)
    .values({ id, key, createdByDevice: deviceId, expiresAt })
    .returning();

  await db.insert(participantsTable).values({
    sessionId: id,
    deviceId,
    displayName,
  });

  res.status(201).json(formatSession(session, displayName));
});

router.get("/sessions/by-key/:key", async (req, res): Promise<void> => {
  const key = Array.isArray(req.params.key) ? req.params.key[0] : req.params.key;
  const now = Date.now();

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(and(eq(sessionsTable.key, key), sql`${sessionsTable.expiresAt} > ${now}`));

  if (!session) {
    res.status(404).json({ error: "Key not found or expired" });
    return;
  }

  res.json(formatSession(session));
});

router.get("/sessions/:sessionId", async (req, res): Promise<void> => {
  const sessionId = Array.isArray(req.params.sessionId)
    ? req.params.sessionId[0]
    : req.params.sessionId;

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  res.json(formatSession(session));
});

router.post("/sessions/:sessionId/participants", async (req, res): Promise<void> => {
  const sessionId = Array.isArray(req.params.sessionId)
    ? req.params.sessionId[0]
    : req.params.sessionId;
  const { deviceId, displayName } = req.body as { deviceId?: string; displayName?: string };

  if (!deviceId || !displayName) {
    res.status(400).json({ error: "deviceId and displayName are required" });
    return;
  }

  const [session] = await db
    .select()
    .from(sessionsTable)
    .where(eq(sessionsTable.id, sessionId));

  if (!session) {
    res.status(404).json({ error: "Session not found" });
    return;
  }

  await db
    .insert(participantsTable)
    .values({ sessionId, deviceId, displayName })
    .onConflictDoUpdate({
      target: [participantsTable.sessionId, participantsTable.deviceId],
      set: { displayName },
    });

  res.status(201).json(formatSession(session, displayName));
});

router.get("/sessions/:sessionId/participants", async (req, res): Promise<void> => {
  const sessionId = Array.isArray(req.params.sessionId)
    ? req.params.sessionId[0]
    : req.params.sessionId;

  const participants = await db
    .select()
    .from(participantsTable)
    .where(eq(participantsTable.sessionId, sessionId));

  res.json(
    participants.map((p) => ({
      deviceId: p.deviceId,
      displayName: p.displayName,
      joinedAt: p.joinedAt.toISOString(),
    })),
  );
});

router.get("/sessions/:sessionId/messages", async (req, res): Promise<void> => {
  const sessionId = Array.isArray(req.params.sessionId)
    ? req.params.sessionId[0]
    : req.params.sessionId;

  const msgs = await db
    .select()
    .from(messagesTable)
    .where(eq(messagesTable.sessionId, sessionId))
    .orderBy(messagesTable.createdAt);

  res.json(
    msgs.map((m) => ({
      id: m.id,
      sessionId: m.sessionId,
      senderDeviceId: m.senderDeviceId,
      content: m.content,
      type: m.type,
      metadata: m.metadata ?? null,
      createdAt: m.createdAt.toISOString(),
    })),
  );
});

router.post("/sessions/:sessionId/messages", async (req, res): Promise<void> => {
  const sessionId = Array.isArray(req.params.sessionId)
    ? req.params.sessionId[0]
    : req.params.sessionId;
  const { senderDeviceId, content, type, metadata } = req.body as {
    senderDeviceId?: string;
    content?: string;
    type?: string;
    metadata?: Record<string, unknown> | null;
  };

  if (!senderDeviceId || content == null || !type) {
    res.status(400).json({ error: "senderDeviceId, content, and type are required" });
    return;
  }

  const id = generateId();

  const [msg] = await db
    .insert(messagesTable)
    .values({
      id,
      sessionId,
      senderDeviceId,
      content,
      type,
      metadata: metadata ?? null,
    })
    .returning();

  res.status(201).json({
    id: msg.id,
    sessionId: msg.sessionId,
    senderDeviceId: msg.senderDeviceId,
    content: msg.content,
    type: msg.type,
    metadata: msg.metadata ?? null,
    createdAt: msg.createdAt.toISOString(),
  });
});

export default router;
