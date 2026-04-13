const CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*";

export function generateSecretKey(): string {
  let key = "";
  for (let i = 0; i < 16; i++) {
    const idx = Math.floor(Math.random() * CHARS.length);
    key += CHARS[idx];
  }
  return key;
}

export function formatKeyForDisplay(key: string): string {
  return key.match(/.{1,4}/g)?.join(" - ") ?? key;
}

export type ExpiryOption = {
  label: string;
  value: number;
};

export const EXPIRY_OPTIONS: ExpiryOption[] = [
  { label: "1 Hour", value: 3600000 },
  { label: "24 Hours", value: 86400000 },
  { label: "48 Hours", value: 172800000 },
  { label: "72 Hours", value: 259200000 },
];

export function getExpiryLabel(ms: number): string {
  const option = EXPIRY_OPTIONS.find((o) => o.value === ms);
  return option?.label ?? "Unknown";
}

export function isSessionExpired(createdAt: number, expiryMs: number): boolean {
  return Date.now() > createdAt + expiryMs;
}

export function getRemainingTime(createdAt: number, expiryMs: number): string {
  const remaining = createdAt + expiryMs - Date.now();
  if (remaining <= 0) return "Expired";
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export function encryptMessage(text: string, _key: string): string {
  const encoded = text
    .split("")
    .map((c) => String.fromCharCode(c.charCodeAt(0) + 3))
    .join("");
  return btoa(encoded);
}

export function decryptMessage(encrypted: string, _key: string): string {
  const decoded = atob(encrypted);
  return decoded
    .split("")
    .map((c) => String.fromCharCode(c.charCodeAt(0) - 3))
    .join("");
}
