import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";
import { formatKeyForDisplay } from "@/utils/crypto";

interface KeyDisplayProps {
  secretKey: string;
}

export function KeyDisplay({ secretKey }: KeyDisplayProps) {
  const colors = useColors();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (Platform.OS !== "web") {
      const Clipboard = await import("expo-clipboard");
      await Clipboard.setStringAsync(secretKey);
    }
    if (Platform.OS !== "web") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>YOUR SECRET KEY</Text>
      <Text style={[styles.key, { color: colors.primary }]}>
        {formatKeyForDisplay(secretKey)}
      </Text>
      <Pressable
        onPress={handleCopy}
        style={({ pressed }) => [
          styles.copyBtn,
          { backgroundColor: colors.secondary, borderRadius: colors.radius, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Feather name={copied ? "check" : "copy"} size={16} color={colors.primary} />
        <Text style={[styles.copyText, { color: colors.primary }]}>
          {copied ? "Copied" : "Copy Key"}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
    gap: 16,
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  key: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  copyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  copyText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
