import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ActionButton } from "@/components/ActionButton";
import { useChat } from "@/context/ChatContext";
import { useColors } from "@/hooks/useColors";

export default function EnterKeyScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { joinSession } = useChat();

  const [key, setKey] = useState("");
  const [error, setError] = useState("");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const handleJoin = () => {
    const cleanKey = key.replace(/[\s-]/g, "");
    if (cleanKey.length !== 16) {
      setError("Key must be exactly 16 characters");
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      return;
    }
    const success = joinSession(cleanKey);
    if (success) {
      router.replace("/chat");
    } else {
      setError("Invalid or expired key");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Enter Key</Text>
        <View style={{ width: 22 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 16 }]}>
        <View style={styles.section}>
          <Feather name="log-in" size={48} color={colors.primary} style={styles.icon} />
          <Text style={[styles.description, { color: colors.mutedForeground }]}>
            Enter the 16-character secret key shared with you to join an encrypted session.
          </Text>
        </View>

        <View style={styles.inputSection}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>SECRET KEY</Text>
          <TextInput
            style={[
              styles.input,
              {
                color: colors.foreground,
                backgroundColor: colors.card,
                borderColor: error ? colors.destructive : colors.border,
                borderRadius: colors.radius,
              },
            ]}
            placeholder="Enter 16-character key..."
            placeholderTextColor={colors.mutedForeground}
            value={key}
            onChangeText={(t) => {
              setKey(t);
              setError("");
            }}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={22}
          />
          {error ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={13} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
            </View>
          ) : null}
        </View>

        <ActionButton
          title="Join Session"
          onPress={handleJoin}
          disabled={key.replace(/[\s-]/g, "").length < 16}
        />

        <View style={[styles.infoCard, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <Feather name="info" size={14} color={colors.primary} />
          <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
            The key is case-sensitive and may include letters, numbers, and symbols.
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
  inputSection: {
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  input: {
    padding: 16,
    fontSize: 18,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 1,
    textAlign: "center",
    borderWidth: 1,
  },
  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  errorText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderWidth: 1,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 18,
  },
});
