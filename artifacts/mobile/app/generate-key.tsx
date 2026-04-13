import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/ActionButton";
import { ExpirySelector } from "@/components/ExpirySelector";
import { KeyDisplay } from "@/components/KeyDisplay";
import { useChat } from "@/context/ChatContext";
import { useColors } from "@/hooks/useColors";
import { generateSecretKey } from "@/utils/crypto";

export default function GenerateKeyScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { createSession } = useChat();

  const [key, setKey] = useState<string | null>(null);
  const [expiry, setExpiry] = useState(86400000);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const handleGenerate = () => {
    setKey(generateSecretKey());
  };

  const handleStart = () => {
    if (!key) return;
    createSession(key, expiry);
    router.replace("/chat");
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Generate Key</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 16 }]}>
        <View style={styles.section}>
          <Feather name="shield" size={48} color={colors.primary} style={styles.icon} />
          <Text style={[styles.description, { color: colors.mutedForeground }]}>
            Generate a secure 16-character key to start an encrypted session. Share it with your contact through a secure channel.
          </Text>
        </View>

        <ExpirySelector selected={expiry} onSelect={setExpiry} />

        {key ? (
          <View style={styles.keySection}>
            <KeyDisplay secretKey={key} />
            <ActionButton title="Start Session" onPress={handleStart} />
            <ActionButton
              title="Regenerate"
              onPress={handleGenerate}
              variant="secondary"
            />
          </View>
        ) : (
          <ActionButton title="Generate Secret Key" onPress={handleGenerate} />
        )}

        <View style={[styles.warning, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <Feather name="alert-triangle" size={14} color={colors.warning} />
          <Text style={[styles.warningText, { color: colors.mutedForeground }]}>
            This key is single-use and will expire after the selected duration. Store it safely.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  content: {
    paddingHorizontal: 24,
    gap: 24,
    paddingTop: 16,
  },
  section: {
    alignItems: "center",
    gap: 12,
  },
  icon: {
    marginBottom: 4,
  },
  description: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  keySection: {
    gap: 12,
  },
  warning: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderWidth: 1,
  },
  warningText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
