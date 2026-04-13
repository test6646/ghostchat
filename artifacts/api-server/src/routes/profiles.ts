import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, profilesTable } from "@workspace/db";

const router: IRouter = Router();

router.post("/profiles", async (req, res): Promise<void> => {
  const { deviceId, codeName, avatarColor } = req.body as {
    deviceId?: string;
    codeName?: string;
    avatarColor?: string;
  };

  if (!deviceId || !codeName || !avatarColor) {
    res.status(400).json({ error: "deviceId, codeName, and avatarColor are required" });
    return;
  }

  const [profile] = await db
    .insert(profilesTable)
    .values({ deviceId, codeName, avatarColor })
    .onConflictDoUpdate({
      target: profilesTable.deviceId,
      set: { codeName, avatarColor },
    })
    .returning();

  res.json({
    deviceId: profile.deviceId,
    codeName: profile.codeName,
    avatarColor: profile.avatarColor,
    createdAt: profile.createdAt.toISOString(),
  });
});

router.get("/profiles/:deviceId", async (req, res): Promise<void> => {
  const deviceId = Array.isArray(req.params.deviceId)
    ? req.params.deviceId[0]
    : req.params.deviceId;

  const [profile] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.deviceId, deviceId));

  if (!profile) {
    res.status(404).json({ error: "Profile not found" });
    return;
  }

  res.json({
    deviceId: profile.deviceId,
    codeName: profile.codeName,
    avatarColor: profile.avatarColor,
    createdAt: profile.createdAt.toISOString(),
  });
});

export default router;
