import { Feather } from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { type ApiSession, api } from "@/services/api";
import { EXPIRY_OPTIONS, formatKeyForDisplay } from "@/utils/crypto";

export default function KeysScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deviceId, profile } = useApp();
  const queryClient = useQueryClient();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const [genName, setGenName] = useState("");
  const [genExpiry, setGenExpiry] = useState(86400000);
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);

  const [enteredKey, setEnteredKey] = useState("");
  const [enteredKeyError, setEnteredKeyError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [foundSession, setFoundSession] = useState<ApiSession | null>(null);
  const [chatName, setChatName] = useState("");
  const [showNameModal, setShowNameModal] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const createMutation = useMutation({
    mutationFn: () =>
      api.createSession({
        deviceId,
        expiresInMs: genExpiry,
        displayName: genName.trim() || `${profile?.codeName ?? "Agent"}'s Chat`,
      }),
    onSuccess: (session) => {
      setGeneratedKey(session.key);
      queryClient.invalidateQueries({ queryKey: ["sessions", deviceId] });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    },
    onError: () => Alert.alert("Error", "Failed to create session"),
  });

  const handleValidateKey = async () => {
    const clean = enteredKey.replace(/[\s-]/g, "");
    if (clean.length !== 16) {
      setEnteredKeyError("Key must be exactly 16 characters");
      return;
    }
    setIsValidating(true);
    setEnteredKeyError("");
    try {
      const session = await api.getSessionByKey(clean);
      setFoundSession(session);
      setChatName("");
      setShowNameModal(true);
    } catch {
      setEnteredKeyError("Key not found or expired");
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
    } finally {
      setIsValidating(false);
    }
  };

  const handleJoin = async () => {
    if (!foundSession || !chatName.trim()) return;
    setIsJoining(true);
    try {
      await api.joinSession(foundSession.id, {
        deviceId,
        displayName: chatName.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ["sessions", deviceId] });
      setShowNameModal(false);
      setEnteredKey("");
      setFoundSession(null);
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      router.push(`/chat/${foundSession.id}`);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to join session";
      Alert.alert("Error", msg);
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Keys</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <View style={styles.sectionHeader}>
            <Feather name="plus-circle" size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Generate Key</Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
            Create a new encrypted session. Share the key with your contact.
          </Text>

          <Text style={[styles.label, { color: colors.mutedForeground }]}>CHAT NAME (optional)</Text>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, borderRadius: colors.radius }]}
            placeholder="e.g. Mission Alpha..."
            placeholderTextColor={colors.mutedForeground}
            value={genName}
            onChangeText={setGenName}
            maxLength={32}
          />

          <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 12 }]}>SESSION DURATION</Text>
          <View style={styles.expiryRow}>
            {EXPIRY_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                onPress={() => setGenExpiry(opt.value)}
                style={[
                  styles.expiryBtn,
                  {
                    backgroundColor: genExpiry === opt.value ? colors.primary : colors.secondary,
                    borderColor: genExpiry === opt.value ? colors.primary : colors.border,
                    borderRadius: colors.radius,
                  },
                ]}
              >
                <Text style={[styles.expiryText, { color: genExpiry === opt.value ? colors.primaryForeground : colors.secondaryForeground }]}>
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {generatedKey ? (
            <View style={styles.keyResult}>
              <View style={[styles.keyBox, { backgroundColor: colors.secondary, borderColor: colors.primary, borderRadius: colors.radius }]}>
                <Text style={[styles.keyText, { color: colors.primary }]}>
                  {formatKeyForDisplay(generatedKey)}
                </Text>
              </View>
              <Text style={[styles.keyHint, { color: colors.mutedForeground }]}>
                Share this key securely. It expires after the selected duration.
              </Text>
              <Pressable
                onPress={() => router.push(`/chat/${queryClient.getQueryData<{ id: string }[]>(["sessions", deviceId])?.[0]?.id ?? ""}`)}
                style={({ pressed }) => [
                  styles.goToChatBtn,
                  { backgroundColor: colors.secondary, borderRadius: colors.radius, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <Feather name="message-circle" size={16} color={colors.primary} />
                <Text style={[styles.goToChatText, { color: colors.primary }]}>Go to Chats</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => createMutation.mutate()} disabled={createMutation.isPending}>
              <LinearGradient
                colors={[colors.primary, "#8A7B5A"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.generateBtn, { borderRadius: colors.radius, opacity: createMutation.isPending ? 0.8 : 1 }]}
              >
                {createMutation.isPending ? (
                  <ActivityIndicator color={colors.primaryForeground} />
                ) : (
                  <>
                    <Feather name="key" size={16} color={colors.primaryForeground} />
                    <Text style={[styles.generateBtnText, { color: colors.primaryForeground }]}>
                      Generate Secret Key
                    </Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          )}
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <View style={styles.sectionHeader}>
            <Feather name="log-in" size={18} color={colors.primary} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Enter Key</Text>
          </View>
          <Text style={[styles.sectionDesc, { color: colors.mutedForeground }]}>
            Join an existing encrypted session with a shared key.
          </Text>

          <Text style={[styles.label, { color: colors.mutedForeground }]}>SECRET KEY</Text>
          <TextInput
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: enteredKeyError ? colors.destructive : colors.border, borderRadius: colors.radius, textAlign: "center", letterSpacing: 2 }]}
            placeholder="Enter 16-character key"
            placeholderTextColor={colors.mutedForeground}
            value={enteredKey}
            onChangeText={(t) => {
              setEnteredKey(t);
              setEnteredKeyError("");
            }}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={22}
          />
          {enteredKeyError ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={13} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>{enteredKeyError}</Text>
            </View>
          ) : null}

          <Pressable
            onPress={handleValidateKey}
            disabled={isValidating || enteredKey.replace(/[\s-]/g, "").length < 16}
            style={({ pressed }) => [
              styles.validateBtn,
              {
                backgroundColor: colors.secondary,
                borderColor: colors.border,
                borderRadius: colors.radius,
                opacity: (isValidating || enteredKey.replace(/[\s-]/g, "").length < 16) ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}
          >
            {isValidating ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <>
                <Feather name="search" size={16} color={colors.primary} />
                <Text style={[styles.validateBtnText, { color: colors.primary }]}>Validate Key</Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={showNameModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderRadius: colors.radius }]}>
            <View style={styles.modalHeader}>
              <Feather name="message-circle" size={20} color={colors.primary} />
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Name This Chat</Text>
            </View>
            <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
              Key found! Give this chat a name so you can identify it.
            </Text>
            <TextInput
              style={[styles.input, { color: colors.foreground, backgroundColor: colors.secondary, borderColor: colors.border, borderRadius: colors.radius }]}
              placeholder="e.g. Operation Nightfall..."
              placeholderTextColor={colors.mutedForeground}
              value={chatName}
              onChangeText={setChatName}
              autoFocus
              maxLength={32}
            />
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => { setShowNameModal(false); setFoundSession(null); }}
                style={[styles.modalCancelBtn, { backgroundColor: colors.secondary, borderRadius: colors.radius }]}
              >
                <Text style={[styles.modalCancelText, { color: colors.mutedForeground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleJoin}
                disabled={!chatName.trim() || isJoining}
                style={[styles.modalJoinBtn, { backgroundColor: colors.primary, borderRadius: colors.radius, opacity: (!chatName.trim() || isJoining) ? 0.5 : 1 }]}
              >
                {isJoining ? (
                  <ActivityIndicator size="small" color={colors.primaryForeground} />
                ) : (
                  <Text style={[styles.modalJoinText, { color: colors.primaryForeground }]}>Join Chat</Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1 },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  content: { paddingHorizontal: 16, paddingTop: 20, gap: 16 },
  section: { padding: 20, gap: 12, borderWidth: 1 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  sectionTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  sectionDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  input: { padding: 14, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  expiryRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  expiryBtn: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  expiryText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  generateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14 },
  generateBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  keyResult: { gap: 10 },
  keyBox: { padding: 16, alignItems: "center", borderWidth: 1 },
  keyText: { fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  keyHint: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center" },
  goToChatBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12 },
  goToChatText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  errorText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  validateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderWidth: 1 },
  validateBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "flex-end" },
  modalContent: { margin: 16, padding: 24, gap: 14, marginBottom: 24 },
  modalHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  modalDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
  modalCancelBtn: { flex: 1, paddingVertical: 14, alignItems: "center" },
  modalCancelText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  modalJoinBtn: { flex: 1, paddingVertical: 14, alignItems: "center" },
  modalJoinText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
