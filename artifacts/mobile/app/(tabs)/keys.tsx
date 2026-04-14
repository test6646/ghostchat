import { Feather } from "@expo/vector-icons";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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
import { type ApiSession, api } from "@/services/api";
import { EXPIRY_OPTIONS, MAX_URL_LENGTH } from "@/utils/crypto";

const TABS = ["/(tabs)/chats", "/(tabs)/keys", "/(tabs)/profile"] as const;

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
  const [generatedSessionId, setGeneratedSessionId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [enteredKey, setEnteredKey] = useState("");
  const [enteredKeyError, setEnteredKeyError] = useState("");
  const [isValidating, setIsValidating] = useState(false);
  const [foundSession, setFoundSession] = useState<ApiSession | null>(null);
  const [chatName, setChatName] = useState("");
  const [showNameModal, setShowNameModal] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  const cleanKey = enteredKey.replace(/[\s\-]/g, "");
  const canValidate = cleanKey.length === 16;

  const swipePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60) router.navigate("/(tabs)/profile");
        else if (g.dx > 60) router.navigate("/(tabs)/chats");
      },
    }),
  ).current;

  const createMutation = useMutation({
    mutationFn: () =>
      api.createSession({
        deviceId,
        expiresInMs: genExpiry,
        displayName: genName.trim() || `${profile?.codeName ?? "Agent"}'s Chat`,
      }),
    onSuccess: (session) => {
      setGeneratedKey(session.key);
      setGeneratedSessionId(session.id);
      queryClient.invalidateQueries({ queryKey: ["sessions", deviceId] });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    },
    onError: () => Alert.alert("Error", "Failed to create session"),
  });

  const handleCopyKey = async () => {
    if (!generatedKey) return;
    await Clipboard.setStringAsync(generatedKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  const handleValidateKey = async () => {
    if (!canValidate) return;
    setIsValidating(true);
    setEnteredKeyError("");
    try {
      const session = await api.getSessionByKey(cleanKey);
      const alreadyParticipant = await api
        .getParticipants(session.id)
        .then((ps) => ps.some((p) => p.deviceId === deviceId))
        .catch(() => false);

      if (alreadyParticipant) {
        router.push(`/chat/${session.id}`);
        return;
      }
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
      Alert.alert("Error", e instanceof Error ? e.message : "Failed to join session");
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]} {...swipePan.panHandlers}>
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
            placeholder={`${profile?.codeName ?? "Agent"}'s Chat`}
            placeholderTextColor={colors.mutedForeground}
            value={genName}
            onChangeText={setGenName}
            maxLength={32}
          />

          <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 12 }]}>
            SESSION DURATION (hours)
          </Text>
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
                <Text style={[styles.keyText, { color: colors.primary }]} selectable>
                  {generatedKey}
                </Text>
              </View>
              <Text style={[styles.keyHint, { color: colors.mutedForeground }]}>
                Share this key with your contact. It expires in {EXPIRY_OPTIONS.find((o) => o.value === genExpiry)?.label}h.
              </Text>
              <View style={styles.keyActions}>
                <Pressable
                  onPress={handleCopyKey}
                  style={({ pressed }) => [
                    styles.keyActionBtn,
                    { backgroundColor: copied ? colors.success + "20" : colors.secondary, borderRadius: colors.radius, borderColor: copied ? colors.success : colors.border, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <Feather name={copied ? "check" : "copy"} size={15} color={copied ? colors.success : colors.primary} />
                  <Text style={[styles.keyActionText, { color: copied ? colors.success : colors.primary }]}>
                    {copied ? "Copied!" : "Copy Key"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setGeneratedKey(null);
                    setGeneratedSessionId(null);
                    setGenName("");
                  }}
                  style={({ pressed }) => [
                    styles.keyActionBtn,
                    { backgroundColor: colors.secondary, borderRadius: colors.radius, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
                  ]}
                >
                  <Feather name="refresh-cw" size={15} color={colors.mutedForeground} />
                  <Text style={[styles.keyActionText, { color: colors.mutedForeground }]}>New Key</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => generatedSessionId && router.push(`/chat/${generatedSessionId}`)}
                style={({ pressed }) => [styles.goToChatBtn, { backgroundColor: colors.secondary, borderRadius: colors.radius, opacity: pressed ? 0.8 : 1 }]}
              >
                <Feather name="message-circle" size={16} color={colors.primary} />
                <Text style={[styles.goToChatText, { color: colors.primary }]}>Open Chat</Text>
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

          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>SECRET KEY</Text>
            <Text style={[styles.charCount, { color: cleanKey.length === 16 ? colors.success : cleanKey.length > 16 ? colors.destructive : colors.mutedForeground }]}>
              {cleanKey.length}/16
            </Text>
          </View>
          <TextInput
            style={[
              styles.input,
              styles.keyInput,
              {
                color: cleanKey.length === 16 ? colors.primary : colors.foreground,
                backgroundColor: colors.secondary,
                borderColor: enteredKeyError ? colors.destructive : cleanKey.length === 16 ? colors.primary : colors.border,
                borderRadius: colors.radius,
              },
            ]}
            placeholder="Enter exactly 16 characters"
            placeholderTextColor={colors.mutedForeground}
            value={enteredKey}
            onChangeText={(t) => {
              setEnteredKey(t);
              setEnteredKeyError("");
            }}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={16}
          />
          {enteredKeyError ? (
            <View style={styles.errorRow}>
              <Feather name="alert-circle" size={13} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>{enteredKeyError}</Text>
            </View>
          ) : cleanKey.length > 0 && cleanKey.length < 16 ? (
            <Text style={[styles.hintText, { color: colors.mutedForeground }]}>
              {16 - cleanKey.length} more characters needed
            </Text>
          ) : null}

          <Pressable
            onPress={handleValidateKey}
            disabled={!canValidate || isValidating}
            style={({ pressed }) => [
              styles.validateBtn,
              {
                backgroundColor: canValidate && !isValidating ? colors.primary : colors.secondary,
                borderColor: canValidate && !isValidating ? colors.primary : colors.border,
                borderRadius: colors.radius,
                opacity: !canValidate ? 0.4 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {isValidating ? (
              <ActivityIndicator size="small" color={canValidate ? colors.primaryForeground : colors.mutedForeground} />
            ) : (
              <>
                <Feather name="search" size={16} color={canValidate ? colors.primaryForeground : colors.mutedForeground} />
                <Text style={[styles.validateBtnText, { color: canValidate ? colors.primaryForeground : colors.mutedForeground }]}>
                  Validate Key
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </ScrollView>

      <Modal visible={showNameModal} transparent animationType="slide">
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderRadius: colors.radius }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconRing, { borderColor: colors.primary }]}>
                <Feather name="message-circle" size={20} color={colors.primary} />
              </View>
              <Text style={[styles.modalTitle, { color: colors.foreground }]}>Name This Chat</Text>
            </View>
            <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
              Key verified. Give this chat a name to identify it in your list.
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
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  charCount: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  input: { padding: 14, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  keyInput: { textAlign: "center", letterSpacing: 3, fontFamily: "Inter_600SemiBold" },
  expiryRow: { flexDirection: "row", gap: 8 },
  expiryBtn: { flex: 1, paddingVertical: 12, alignItems: "center", borderWidth: 1 },
  expiryText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  generateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14 },
  generateBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  keyResult: { gap: 10 },
  keyBox: { padding: 20, alignItems: "center", borderWidth: 1.5 },
  keyText: { fontSize: 20, fontFamily: "Inter_700Bold", letterSpacing: 2 },
  keyHint: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center" },
  keyActions: { flexDirection: "row", gap: 8 },
  keyActionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderWidth: 1 },
  keyActionText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  goToChatBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 12 },
  goToChatText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  errorText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  hintText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  validateBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14, borderWidth: 1, marginTop: 4 },
  validateBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  modalOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "flex-end" },
  modalContent: { margin: 16, padding: 24, gap: 14, marginBottom: 24 },
  modalHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  modalIconRing: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  modalTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  modalDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
  modalCancelBtn: { flex: 1, paddingVertical: 14, alignItems: "center" },
  modalCancelText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  modalJoinBtn: { flex: 1, paddingVertical: 14, alignItems: "center" },
  modalJoinText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
