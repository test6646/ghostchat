import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

import type { ApiProfile } from "@/services/api";
import { api } from "@/services/api";

const DEVICE_ID_KEY = "@ghostchat_device_id";

function generateDeviceId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 12);
}

interface AppContextType {
  deviceId: string;
  profile: ApiProfile | null;
  isLoadingProfile: boolean;
  hasOnboarded: boolean;
  saveProfile: (codeName: string, avatarColor: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [deviceId, setDeviceId] = useState("");
  const [profile, setProfile] = useState<ApiProfile | null>(null);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);

  useEffect(() => {
    (async () => {
      let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
      if (!id) {
        id = generateDeviceId();
        await AsyncStorage.setItem(DEVICE_ID_KEY, id);
      }
      setDeviceId(id);
      try {
        const p = await api.getProfile(id);
        setProfile(p);
      } catch {
        setProfile(null);
      }
      setIsLoadingProfile(false);
    })();
  }, []);

  const saveProfile = useCallback(
    async (codeName: string, avatarColor: string) => {
      const p = await api.upsertProfile({ deviceId, codeName, avatarColor });
      setProfile(p);
    },
    [deviceId],
  );

  return (
    <AppContext.Provider
      value={{
        deviceId,
        profile,
        isLoadingProfile,
        hasOnboarded: !!profile,
        saveProfile,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
