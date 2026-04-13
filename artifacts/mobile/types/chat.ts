export type MessageType = "text" | "image" | "url" | "location" | "reminder";

export interface ChatMessage {
  id: string;
  type: MessageType;
  content: string;
  senderId: string;
  timestamp: number;
  encrypted: boolean;
  metadata?: {
    latitude?: number;
    longitude?: number;
    url?: string;
    imageUri?: string;
    reminderTime?: number;
    reminderText?: string;
  };
}

export interface ChatSession {
  id: string;
  key: string;
  createdAt: number;
  expiryMs: number;
  isCreator: boolean;
  connected: boolean;
  imageCount: number;
  messages: ChatMessage[];
}

export type WalkieTalkieStatus =
  | "idle"
  | "requesting"
  | "incoming"
  | "active"
  | "hold";

export interface WalkieTalkieState {
  status: WalkieTalkieStatus;
  isTalking: boolean;
  myTurn: boolean;
  duration: number;
}
