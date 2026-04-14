export function formatKeyForDisplay(key: string): string {
  return key.match(/.{1,4}/g)?.join(" - ") ?? key;
}

export type ExpiryOption = {
  label: string;
  value: number;
};

export const EXPIRY_OPTIONS: ExpiryOption[] = [
  { label: "1", value: 3600000 },
  { label: "24", value: 86400000 },
  { label: "48", value: 172800000 },
  { label: "72", value: 259200000 },
];

export const MAX_IMAGES_PER_SESSION = 10;
export const MAX_URL_LENGTH = 500;

export function isSessionExpired(expiresAt: number): boolean {
  return Date.now() > expiresAt;
}

export function getRemainingTime(expiresAt: number): string {
  const remaining = expiresAt - Date.now();
  if (remaining <= 0) return "Expired";
  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function encryptMessage(text: string, _key: string): string {
  return btoa(
    encodeURIComponent(text).replace(/%([0-9A-F]{2})/g, (_, p1: string) =>
      String.fromCharCode(parseInt(p1, 16)),
    ),
  );
}

export function decryptMessage(encrypted: string, _key: string): string {
  try {
    return decodeURIComponent(
      atob(encrypted)
        .split("")
        .map((c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)
        .join(""),
    );
  } catch {
    return "[Encrypted message]";
  }
}

export const AVATAR_COLORS = [
  "#AD9A72",
  "#7B9E87",
  "#8B7BAC",
  "#AC7B7B",
  "#7B8FAC",
  "#AC9A7B",
  "#7BACAC",
];

export function getAvatarInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function formatRelativeTime(isoString: string): string {
  const diff = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}
