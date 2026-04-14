import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  PanResponder,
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
import { AVATAR_COLORS, getAvatarInitials } from "@/utils/crypto";

export default function ProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { profile, saveProfile, deviceId } = useApp();
  const router = useRouter();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const swipePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx > 60) router.navigate("/(tabs)/keys");
      },
    }),
  ).current;

  const [codeName, setCodeName] = useState(profile?.codeName ?? "");
  const [selectedColor, setSelectedColor] = useState(profile?.avatarColor ?? AVATAR_COLORS[0]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setCodeName(profile.codeName);
      setSelectedColor(profile.avatarColor);
    }
  }, [profile]);

  const handleSave = async () => {
    if (!codeName.trim()) {
      Alert.alert("Error", "Codename cannot be empty");
      return;
    }
    setSaving(true);
    try {
      await saveProfile(codeName.trim(), selectedColor);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch {
      Alert.alert("Error", "Failed to save profile");
    } finally {
      setSaving(false);
    }
  };

  const initials = getAvatarInitials(codeName || profile?.codeName || "??");

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      {...swipePan.panHandlers}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: topPadding + 24, paddingBottom: bottomPadding + 100 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.avatarSection}>
          <View
            style={[
              styles.avatarRing,
              { borderColor: selectedColor + "80", borderRadius: 50 },
            ]}
          >
            <View
              style={[styles.avatarCircle, { backgroundColor: selectedColor, borderRadius: 44 }]}
            >
              <Text style={styles.avatarInitials}>{initials}</Text>
            </View>
          </View>
          <Text style={[styles.currentName, { color: colors.foreground }]}>
            {profile?.codeName ?? "Unknown Agent"}
          </Text>
          <View
            style={[
              styles.anonBadge,
              { backgroundColor: colors.primary + "15", borderRadius: 16 },
            ]}
          >
            <Ionicons name="shield-checkmark" size={12} color={colors.primary} />
            <Text style={[styles.anonText, { color: colors.primary }]}>Anonymous Agent</Text>
          </View>
        </View>

        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Identity</Text>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>CODENAME</Text>
            <TextInput
              style={[
                styles.input,
                {
                  color: colors.foreground,
                  backgroundColor: colors.secondary,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                },
              ]}
              value={codeName}
              onChangeText={setCodeName}
              placeholder="Agent codename..."
              placeholderTextColor={colors.mutedForeground}
              maxLength={24}
              autoCorrect={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>AGENT COLOR</Text>
            <View style={styles.colorRow}>
              {AVATAR_COLORS.map((c) => (
                <Pressable
                  key={c}
                  onPress={() => setSelectedColor(c)}
                  style={[
                    styles.colorSwatch,
                    { backgroundColor: c },
                    selectedColor === c && { borderWidth: 3, borderColor: "#FFFFFF" },
                  ]}
                >
                  {selectedColor === c && (
                    <Ionicons name="checkmark" size={14} color="#0F0E0E" />
                  )}
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable
            onPress={handleSave}
            disabled={saving}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                backgroundColor: saved ? colors.success : colors.primary,
                borderRadius: colors.radius,
                opacity: saving ? 0.8 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {saving ? (
              <ActivityIndicator color={colors.primaryForeground} />
            ) : (
              <>
                <Ionicons
                  name={saved ? "checkmark" : "save-outline"}
                  size={16}
                  color={colors.primaryForeground}
                />
                <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>
                  {saved ? "Saved!" : "Save Changes"}
                </Text>
              </>
            )}
          </Pressable>
        </View>

        <View
          style={[
            styles.section,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Device</Text>
          {[
            {
              icon: "hardware-chip-outline" as const,
              label: "Device ID",
              value: `${deviceId.slice(0, 16)}…`,
              valueColor: colors.foreground,
            },
            {
              icon: "lock-closed-outline" as const,
              label: "Privacy",
              value: "End-to-End Encrypted",
              valueColor: colors.primary,
            },
            {
              icon: "person-remove-outline" as const,
              label: "Identity",
              value: "No personal data stored",
              valueColor: colors.foreground,
            },
          ].map((row, i, arr) => (
            <React.Fragment key={row.label}>
              <View style={styles.infoRow}>
                <Ionicons name={row.icon} size={15} color={colors.mutedForeground} />
                <Text style={[styles.infoLabel, { color: colors.mutedForeground }]}>
                  {row.label}
                </Text>
                <Text
                  style={[styles.infoValue, { color: row.valueColor }]}
                  numberOfLines={1}
                >
                  {row.value}
                </Text>
              </View>
              {i < arr.length - 1 && (
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
              )}
            </React.Fragment>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 20 },
  avatarSection: { alignItems: "center", gap: 12, paddingBottom: 4 },
  avatarRing: { width: 100, height: 100, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  avatarCircle: { width: 88, height: 88, alignItems: "center", justifyContent: "center" },
  avatarInitials: { fontSize: 30, fontFamily: "Inter_700Bold", color: "#0F0E0E" },
  currentName: { fontSize: 22, fontFamily: "Inter_700Bold" },
  anonBadge: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  anonText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  section: { padding: 20, gap: 16, borderWidth: 1 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  field: { gap: 8 },
  label: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  input: { padding: 14, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  colorRow: { flexDirection: "row", gap: 10, flexWrap: "wrap" },
  colorSwatch: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  saveBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14 },
  saveBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  infoValue: { fontSize: 12, fontFamily: "Inter_500Medium", textAlign: "right", flex: 1 },
  divider: { height: StyleSheet.hairlineWidth },
});
