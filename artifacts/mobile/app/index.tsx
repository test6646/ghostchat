import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useChat } from "@/context/ChatContext";
import { useColors } from "@/hooks/useColors";

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session } = useChat();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  if (session) {
    router.replace("/chat");
    return null;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topPadding + 40 }]}>
      <View style={styles.logoSection}>
        <View style={[styles.logoCircle, { borderColor: colors.primary }]}>
          <Feather name="shield" size={40} color={colors.primary} />
        </View>
        <Text style={[styles.appName, { color: colors.foreground }]}>GhostChat</Text>
        <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
          Secure. Anonymous. Temporary.
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push("/generate-key")}
          style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}
        >
          <LinearGradient
            colors={[colors.primary, "#8A7B5A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.actionCard, { borderRadius: colors.radius }]}
          >
            <View style={styles.actionIcon}>
              <Feather name="key" size={24} color={colors.primaryForeground} />
            </View>
            <View style={styles.actionContent}>
              <Text style={[styles.actionTitle, { color: colors.primaryForeground }]}>Generate Key</Text>
              <Text style={[styles.actionDesc, { color: colors.primaryForeground, opacity: 0.8 }]}>
                Create a one-time secret key
              </Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.primaryForeground} />
          </LinearGradient>
        </Pressable>

        <Pressable
          onPress={() => router.push("/enter-key")}
          style={({ pressed }) => [
            styles.actionCard,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderWidth: 1,
              borderRadius: colors.radius,
              opacity: pressed ? 0.9 : 1,
            },
          ]}
        >
          <View style={[styles.actionIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="log-in" size={24} color={colors.primary} />
          </View>
          <View style={styles.actionContent}>
            <Text style={[styles.actionTitle, { color: colors.foreground }]}>Enter Key</Text>
            <Text style={[styles.actionDesc, { color: colors.mutedForeground }]}>
              Join with a secret key
            </Text>
          </View>
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <View style={styles.features}>
        {[
          { icon: "lock" as const, text: "End-to-End Encrypted" },
          { icon: "clock" as const, text: "Auto-Expiring Sessions" },
          { icon: "user-x" as const, text: "No Identity Required" },
        ].map((feature) => (
          <View key={feature.text} style={styles.featureRow}>
            <Feather name={feature.icon} size={14} color={colors.primary} />
            <Text style={[styles.featureText, { color: colors.mutedForeground }]}>{feature.text}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 24,
  },
  logoSection: {
    alignItems: "center",
    gap: 12,
    marginBottom: 48,
  },
  logoCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  appName: {
    fontSize: 32,
    fontFamily: "Inter_700Bold",
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
  actions: {
    gap: 12,
    marginBottom: 48,
  },
  actionCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 18,
    gap: 14,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  actionContent: {
    flex: 1,
    gap: 2,
  },
  actionTitle: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  actionDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
  features: {
    gap: 12,
    paddingHorizontal: 8,
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  featureText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
  },
});
