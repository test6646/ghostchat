const getBaseUrl = () =>
  process.env.EXPO_PUBLIC_DOMAIN
    ? `https://${process.env.EXPO_PUBLIC_DOMAIN}/api`
    : "/api";

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${getBaseUrl()}${path}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error((err as { error?: string }).error ?? "API error");
  }
  return res.json() as Promise<T>;
}

async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${getBaseUrl()}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Request failed" }));
    throw new Error((err as { error?: string }).error ?? "API error");
  }
  return res.json() as Promise<T>;
}

export interface ApiProfile {
  deviceId: string;
  codeName: string;
  avatarColor: string;
  createdAt: string;
}

export interface ApiSession {
  id: string;
  key: string;
  createdByDevice: string;
  expiresAt: number;
  createdAt: string;
  displayName?: string | null;
}

export interface ApiSessionSummary extends ApiSession {
  lastMessage?: string | null;
  lastMessageAt?: string | null;
}

export interface ApiParticipant {
  deviceId: string;
  displayName: string;
  joinedAt: string;
}

export interface ApiMessage {
  id: string;
  sessionId: string;
  senderDeviceId: string;
  content: string;
  type: "text" | "url" | "location" | "image" | "reminder";
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export const api = {
  upsertProfile: (body: {
    deviceId: string;
    codeName: string;
    avatarColor: string;
  }) => apiPost<ApiProfile>("/profiles", body),

  getProfile: (deviceId: string) =>
    apiGet<ApiProfile>(`/profiles/${encodeURIComponent(deviceId)}`),

  listSessions: (deviceId: string) =>
    apiGet<ApiSessionSummary[]>(`/sessions?deviceId=${encodeURIComponent(deviceId)}`),

  createSession: (body: {
    deviceId: string;
    expiresInMs: number;
    displayName: string;
  }) => apiPost<ApiSession>("/sessions", body),

  getSessionByKey: (key: string) =>
    apiGet<ApiSession>(`/sessions/by-key/${encodeURIComponent(key)}`),

  getSession: (sessionId: string) =>
    apiGet<ApiSession>(`/sessions/${encodeURIComponent(sessionId)}`),

  joinSession: (sessionId: string, body: { deviceId: string; displayName: string }) =>
    apiPost<ApiSession>(`/sessions/${encodeURIComponent(sessionId)}/participants`, body),

  getParticipants: (sessionId: string) =>
    apiGet<ApiParticipant[]>(`/sessions/${encodeURIComponent(sessionId)}/participants`),

  listMessages: (sessionId: string) =>
    apiGet<ApiMessage[]>(`/sessions/${encodeURIComponent(sessionId)}/messages`),

  sendMessage: (
    sessionId: string,
    body: {
      senderDeviceId: string;
      content: string;
      type: string;
      metadata?: Record<string, unknown> | null;
    },
  ) => apiPost<ApiMessage>(`/sessions/${encodeURIComponent(sessionId)}/messages`, body),
};
