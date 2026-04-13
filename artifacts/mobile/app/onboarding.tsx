import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { AVATAR_COLORS } from "@/utils/crypto";

export default function OnboardingScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { saveProfile } = useApp();

  const [codeName, setCodeName] = useState("");
  const [selectedColor, setSelectedColor] = useState(AVATAR_COLORS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const handleContinue = async () => {
    if (!codeName.trim()) {
      setError("Please choose an agent codename");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await saveProfile(codeName.trim(), selectedColor);
      router.replace("/(tabs)/chats");
    } catch {
      setError("Failed to save profile. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPadding + 40, paddingBottom: bottomPadding + 32 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={[styles.logoRing, { borderColor: colors.primary }]}>
            <Feather name="shield" size={36} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.foreground }]}>Welcome, Agent</Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Choose a codename. No real name, no email, no traces.
          </Text>
        </View>

        <View style={styles.form}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>YOUR CODENAME</Text>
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
            placeholder="e.g. Ghost, Shadow, Echo..."
            placeholderTextColor={colors.mutedForeground}
            value={codeName}
            onChangeText={(t) => {
              setCodeName(t);
              setError("");
            }}
            maxLength={24}
            autoCorrect={false}
          />
          {error ? (
            <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>
          ) : null}

          <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 24 }]}>
            AGENT COLOR
          </Text>
          <View style={styles.colorRow}>
            {AVATAR_COLORS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setSelectedColor(c)}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: c },
                  selectedColor === c && styles.colorSwatchSelected,
                ]}
              >
                {selectedColor === c && (
                  <Feather name="check" size={16} color="#0F0E0E" />
                )}
              </Pressable>
            ))}
          </View>

          <View
            style={[
              styles.preview,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <View
              style={[styles.avatarPreview, { backgroundColor: selectedColor, borderRadius: 30 }]}
            >
              <Text style={styles.avatarText}>
                {codeName
                  ? codeName
                      .split(" ")
                      .map((w) => w[0])
                      .join("")
                      .toUpperCase()
                      .slice(0, 2)
                  : "??"}
              </Text>
            </View>
            <Text style={[styles.previewName, { color: colors.foreground }]}>
              {codeName || "Your Codename"}
            </Text>
            <Text style={[styles.previewSub, { color: colors.mutedForeground }]}>Anonymous Agent</Text>
          </View>
        </View>

        <Pressable onPress={handleContinue} disabled={loading} style={{ opacity: loading ? 0.8 : 1 }}>
          <LinearGradient
            colors={[colors.primary, "#8A7B5A"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.continueBtn, { borderRadius: colors.radius }]}
          >
            {loading ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <>
                <Text style={[styles.continueBtnText, { color: colors.primaryForeground }]}>
                  Enter the Field
                </Text>
                <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
              </>
            )}
          </LinearGradient>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 28, gap: 28 },
  header: { alignItems: "center", gap: 12 },
  logoRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  form: { gap: 8 },
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  input: {
    padding: 16,
    fontSize: 16,
    fontFamily: "Inter_500Medium",
    borderWidth: 1,
  },
  error: { fontSize: 12, fontFamily: "Inter_400Regular" },
  colorRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  colorSwatchSelected: {
    borderWidth: 3,
    borderColor: "#FFFFFF",
  },
  preview: {
    marginTop: 16,
    padding: 20,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
  },
  avatarPreview: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 20, fontFamily: "Inter_700Bold", color: "#0F0E0E" },
  previewName: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  previewSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  continueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
  },
  continueBtnText: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
});
