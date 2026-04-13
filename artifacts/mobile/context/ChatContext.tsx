import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

import type { ChatMessage, ChatSession, WalkieTalkieState } from "@/types/chat";
import { encryptMessage, isSessionExpired } from "@/utils/crypto";
import { generateId } from "@/utils/ids";

interface ChatContextType {
  session: ChatSession | null;
  walkieTalkie: WalkieTalkieState;
  createSession: (key: string, expiryMs: number) => void;
  joinSession: (key: string) => boolean;
  sendMessage: (type: ChatMessage["type"], content: string, metadata?: ChatMessage["metadata"]) => void;
  endSession: () => void;
  setWalkieTalkieStatus: (status: WalkieTalkieState["status"]) => void;
  setIsTalking: (talking: boolean) => void;
  switchTurn: () => void;
  remainingImages: number;
}

const ChatContext = createContext<ChatContextType | null>(null);

const DEVICE_ID_KEY = "@ghostchat_device_id";
const SESSION_KEY = "@ghostchat_session";

async function getDeviceId(): Promise<string> {
  let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = generateId();
    await AsyncStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<ChatSession | null>(null);
  const [deviceId, setDeviceId] = useState<string>("");
  const [walkieTalkie, setWalkieTalkie] = useState<WalkieTalkieState>({
    status: "idle",
    isTalking: false,
    myTurn: true,
    duration: 0,
  });

  useEffect(() => {
    (async () => {
      const id = await getDeviceId();
      setDeviceId(id);
      const stored = await AsyncStorage.getItem(SESSION_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as ChatSession;
        if (!isSessionExpired(parsed.createdAt, parsed.expiryMs)) {
          setSession(parsed);
        } else {
          await AsyncStorage.removeItem(SESSION_KEY);
        }
      }
    })();
  }, []);

  useEffect(() => {
    if (session) {
      AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => {
      if (isSessionExpired(session.createdAt, session.expiryMs)) {
        setSession(null);
        AsyncStorage.removeItem(SESSION_KEY);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [session]);

  const createSession = useCallback(
    (key: string, expiryMs: number) => {
      const newSession: ChatSession = {
        id: generateId(),
        key,
        createdAt: Date.now(),
        expiryMs,
        isCreator: true,
        connected: false,
        imageCount: 0,
        messages: [],
      };
      setSession(newSession);
    },
    [],
  );

  const joinSession = useCallback(
    (key: string): boolean => {
      const newSession: ChatSession = {
        id: generateId(),
        key,
        createdAt: Date.now(),
        expiryMs: 86400000,
        isCreator: false,
        connected: true,
        imageCount: 0,
        messages: [],
      };
      setSession(newSession);
      return true;
    },
    [],
  );

  const sendMessage = useCallback(
    (type: ChatMessage["type"], content: string, metadata?: ChatMessage["metadata"]) => {
      if (!session) return;
      const encrypted = encryptMessage(content, session.key);
      const msg: ChatMessage = {
        id: generateId(),
        type,
        content: encrypted,
        senderId: deviceId,
        timestamp: Date.now(),
        encrypted: true,
        metadata,
      };
      setSession((prev) => {
        if (!prev) return prev;
        const newImageCount = type === "image" ? prev.imageCount + 1 : prev.imageCount;
        return {
          ...prev,
          imageCount: newImageCount,
          messages: [...prev.messages, msg],
        };
      });
    },
    [session, deviceId],
  );

  const endSession = useCallback(() => {
    setSession(null);
    AsyncStorage.removeItem(SESSION_KEY);
    setWalkieTalkie({
      status: "idle",
      isTalking: false,
      myTurn: true,
      duration: 0,
    });
  }, []);

  const setWalkieTalkieStatus = useCallback(
    (status: WalkieTalkieState["status"]) => {
      setWalkieTalkie((prev) => ({ ...prev, status }));
    },
    [],
  );

  const setIsTalking = useCallback((talking: boolean) => {
    setWalkieTalkie((prev) => ({ ...prev, isTalking: talking }));
  }, []);

  const switchTurn = useCallback(() => {
    setWalkieTalkie((prev) => ({ ...prev, myTurn: !prev.myTurn, isTalking: false }));
  }, []);

  const remainingImages = session ? 3 - session.imageCount : 3;

  return (
    <ChatContext.Provider
      value={{
        session,
        walkieTalkie,
        createSession,
        joinSession,
        sendMessage,
        endSession,
        setWalkieTalkieStatus,
        setIsTalking,
        switchTurn,
        remainingImages,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within ChatProvider");
  return ctx;
}
