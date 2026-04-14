import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { type ApiSession, type ApiSessionSummary, api } from "@/services/api";
import { EXPIRY_OPTIONS, isSessionExpired } from "@/utils/crypto";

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
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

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
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60) router.navigate("/(tabs)/profile");
        else if (g.dx > 60) router.navigate("/(tabs)/chats");
      },
    }),
  ).current;

  const { data: sessions = [] } = useQuery({
    queryKey: ["sessions", deviceId],
    queryFn: () => api.listSessions(deviceId),
    enabled: !!deviceId,
    refetchInterval: 10000,
  });

  const activeSessions = sessions.filter((s) => !isSessionExpired(s.expiresAt));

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

  const handleCopy = async (key: string) => {
    await Clipboard.setStringAsync(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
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
      const alreadyIn = await api
        .getParticipants(session.id)
        .then((ps) => ps.some((p) => p.deviceId === deviceId))
        .catch(() => false);
      if (alreadyIn) {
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
      await api.joinSession(foundSession.id, { deviceId, displayName: chatName.trim() });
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

  const expiryHours = (EXPIRY_OPTIONS.find((o) => o.value === genExpiry)?.label ?? "24") + "h";

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      {...swipePan.panHandlers}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topPadding + 20, paddingBottom: bottomPadding + 100 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.iconRing, { borderColor: colors.primary + "40", borderRadius: 20 }]}>
              <Ionicons name="add-circle" size={18} color={colors.primary} />
            </View>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Generate Key</Text>
          </View>
          <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
            Create a new encrypted session and share the key with your contact.
          </Text>

          <Text style={[styles.label, { color: colors.mutedForeground }]}>CHAT NAME</Text>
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
            placeholder={`${profile?.codeName ?? "Agent"}'s Chat`}
            placeholderTextColor={colors.mutedForeground}
            value={genName}
            onChangeText={setGenName}
            maxLength={32}
          />

          <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 4 }]}>
            DURATION (HOURS)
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
                <Text
                  style={[
                    styles.expiryText,
                    {
                      color:
                        genExpiry === opt.value ? colors.primaryForeground : colors.secondaryForeground,
                    },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {generatedKey ? (
            <View style={styles.keyResult}>
              <View
                style={[
                  styles.keyBox,
                  { backgroundColor: colors.secondary, borderColor: colors.primary + "60", borderRadius: colors.radius },
                ]}
              >
                <Ionicons name="key" size={14} color={colors.primary} style={{ opacity: 0.7 }} />
                <Text style={[styles.keyText, { color: colors.primary }]} selectable>
                  {generatedKey}
                </Text>
              </View>
              <Text style={[styles.keyHint, { color: colors.mutedForeground }]}>
                Expires in {expiryHours}. Share with your contact.
              </Text>
              <View style={styles.keyBtns}>
                <Pressable
                  onPress={() => handleCopy(generatedKey)}
                  style={({ pressed }) => [
                    styles.keyBtn,
                    {
                      backgroundColor:
                        copiedKey === generatedKey ? colors.success + "18" : colors.secondary,
                      borderRadius: colors.radius,
                      borderColor:
                        copiedKey === generatedKey ? colors.success + "50" : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name={copiedKey === generatedKey ? "checkmark" : "copy-outline"}
                    size={15}
                    color={copiedKey === generatedKey ? colors.success : colors.primary}
                  />
                  <Text
                    style={[
                      styles.keyBtnText,
                      { color: copiedKey === generatedKey ? colors.success : colors.primary },
                    ]}
                  >
                    {copiedKey === generatedKey ? "Copied!" : "Copy"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    generatedSessionId && router.push(`/chat/${generatedSessionId}`)
                  }
                  style={({ pressed }) => [
                    styles.keyBtn,
                    {
                      backgroundColor: colors.primary,
                      borderRadius: colors.radius,
                      borderColor: colors.primary,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Ionicons name="chatbubble-ellipses" size={15} color={colors.primaryForeground} />
                  <Text style={[styles.keyBtnText, { color: colors.primaryForeground }]}>
                    Open Chat
                  </Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => {
                  setGeneratedKey(null);
                  setGeneratedSessionId(null);
                  setGenName("");
                }}
                style={styles.resetLink}
              >
                <Ionicons name="refresh" size={13} color={colors.mutedForeground} />
                <Text style={[styles.resetText, { color: colors.mutedForeground }]}>
                  Generate another key
                </Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={() => createMutation.mutate()} disabled={createMutation.isPending}>
              <LinearGradient
                colors={[colors.primary, "#8A7B5A"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[
                  styles.generateBtn,
                  { borderRadius: colors.radius, opacity: createMutation.isPending ? 0.8 : 1 },
                ]}
              >
                {createMutation.isPending ? (
                  <ActivityIndicator color={colors.primaryForeground} />
                ) : (
                  <>
                    <Ionicons name="key" size={16} color={colors.primaryForeground} />
                    <Text style={[styles.generateBtnText, { color: colors.primaryForeground }]}>
                      Generate Secret Key
                    </Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          )}
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
          ]}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.iconRing, { borderColor: colors.primary + "40", borderRadius: 20 }]}>
              <Ionicons name="enter-outline" size={18} color={colors.primary} />
            </View>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>Enter Key</Text>
          </View>
          <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
            Join an existing session using a shared secret key.
          </Text>

          <View style={styles.labelRow}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>SECRET KEY</Text>
            <Text
              style={[
                styles.charCount,
                {
                  color:
                    cleanKey.length === 16
                      ? colors.success
                      : cleanKey.length > 16
                        ? colors.destructive
                        : colors.mutedForeground,
                },
              ]}
            >
              {cleanKey.length}/16
            </Text>
          </View>
          <TextInput
            style={[
              styles.input,
              styles.keyInputField,
              {
                color: cleanKey.length === 16 ? colors.primary : colors.foreground,
                backgroundColor: colors.secondary,
                borderColor: enteredKeyError
                  ? colors.destructive
                  : cleanKey.length === 16
                    ? colors.primary + "60"
                    : colors.border,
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
              <Ionicons name="alert-circle" size={13} color={colors.destructive} />
              <Text style={[styles.errorText, { color: colors.destructive }]}>{enteredKeyError}</Text>
            </View>
          ) : cleanKey.length > 0 && cleanKey.length < 16 ? (
            <Text style={[styles.hintText, { color: colors.mutedForeground }]}>
              {16 - cleanKey.length} more character{16 - cleanKey.length !== 1 ? "s" : ""} needed
            </Text>
          ) : null}

          <Pressable
            onPress={handleValidateKey}
            disabled={!canValidate || isValidating}
            style={({ pressed }) => [
              styles.validateBtn,
              {
                backgroundColor:
                  canValidate && !isValidating ? colors.primary : colors.secondary,
                borderColor: canValidate && !isValidating ? colors.primary : colors.border,
                borderRadius: colors.radius,
                opacity: !canValidate ? 0.4 : pressed ? 0.85 : 1,
              },
            ]}
          >
            {isValidating ? (
              <ActivityIndicator
                size="small"
                color={canValidate ? colors.primaryForeground : colors.mutedForeground}
              />
            ) : (
              <>
                <Ionicons
                  name="search"
                  size={16}
                  color={canValidate ? colors.primaryForeground : colors.mutedForeground}
                />
                <Text
                  style={[
                    styles.validateBtnText,
                    { color: canValidate ? colors.primaryForeground : colors.mutedForeground },
                  ]}
                >
                  Validate & Join
                </Text>
              </>
            )}
          </Pressable>
        </View>

        {activeSessions.length > 0 && (
          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius },
            ]}
          >
            <View style={styles.cardHeader}>
              <View
                style={[styles.iconRing, { borderColor: colors.primary + "40", borderRadius: 20 }]}
              >
                <Ionicons name="layers-outline" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Active Sessions</Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
              Your live encrypted sessions and their secret keys.
            </Text>
            <View style={styles.sessionList}>
              {activeSessions.map((s, i) => (
                <SessionKeyRow
                  key={s.id}
                  session={s}
                  copiedKey={copiedKey}
                  onCopy={handleCopy}
                  onOpen={() => router.push(`/chat/${s.id}`)}
                  isLast={i === activeSessions.length - 1}
                  colors={colors}
                />
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      <Modal visible={showNameModal} transparent animationType="slide">
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.card, borderRadius: colors.radius },
            ]}
          >
            <View style={styles.cardHeader}>
              <View
                style={[styles.iconRing, { borderColor: colors.primary + "40", borderRadius: 20 }]}
              >
                <Ionicons name="chatbubble-ellipses" size={18} color={colors.primary} />
              </View>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Name This Chat</Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
              Key verified. Give this chat a local name for identification.
            </Text>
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
              placeholder="e.g. Operation Nightfall..."
              placeholderTextColor={colors.mutedForeground}
              value={chatName}
              onChangeText={setChatName}
              autoFocus
              maxLength={32}
            />
            <View style={styles.modalBtns}>
              <Pressable
                onPress={() => {
                  setShowNameModal(false);
                  setFoundSession(null);
                }}
                style={[
                  styles.modalCancelBtn,
                  { backgroundColor: colors.secondary, borderRadius: colors.radius },
                ]}
              >
                <Text style={[styles.modalCancelText, { color: colors.mutedForeground }]}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                onPress={handleJoin}
                disabled={!chatName.trim() || isJoining}
                style={[
                  styles.modalJoinBtn,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: colors.radius,
                    opacity: !chatName.trim() || isJoining ? 0.5 : 1,
                  },
                ]}
              >
                {isJoining ? (
                  <ActivityIndicator size="small" color={colors.primaryForeground} />
                ) : (
                  <Text style={[styles.modalJoinText, { color: colors.primaryForeground }]}>
                    Join Session
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function SessionKeyRow({
  session,
  copiedKey,
  onCopy,
  onOpen,
  isLast,
  colors,
}: {
  session: ApiSessionSummary;
  copiedKey: string | null;
  onCopy: (k: string) => void;
  onOpen: () => void;
  isLast: boolean;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
}) {
  const [revealed, setRevealed] = useState(false);
  const expiresIn = Math.max(0, session.expiresAt - Date.now());
  const hours = Math.floor(expiresIn / 3600000);
  const mins = Math.floor((expiresIn % 3600000) / 60000);
  const timer = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  const isCopied = copiedKey === session.key;

  return (
    <View>
      <View style={styles.sessionRow}>
        <View style={styles.sessionInfo}>
          <Text style={[styles.sessionName, { color: colors.foreground }]} numberOfLines={1}>
            {session.displayName ?? "Untitled"}
          </Text>
          <View style={styles.sessionMeta}>
            <Ionicons name="time-outline" size={11} color={colors.mutedForeground} />
            <Text style={[styles.sessionTimer, { color: colors.mutedForeground }]}>{timer}</Text>
          </View>
        </View>
        <View style={styles.sessionActions}>
          <Pressable
            onPress={() => setRevealed((v) => !v)}
            style={[styles.sessionIconBtn, { backgroundColor: colors.secondary, borderRadius: 8 }]}
            hitSlop={8}
          >
            <Ionicons
              name={revealed ? "eye-off-outline" : "eye-outline"}
              size={15}
              color={colors.primary}
            />
          </Pressable>
          <Pressable
            onPress={() => onCopy(session.key)}
            style={[
              styles.sessionIconBtn,
              {
                backgroundColor: isCopied ? colors.success + "20" : colors.secondary,
                borderRadius: 8,
              },
            ]}
            hitSlop={8}
          >
            <Ionicons
              name={isCopied ? "checkmark" : "copy-outline"}
              size={15}
              color={isCopied ? colors.success : colors.primary}
            />
          </Pressable>
          <Pressable
            onPress={onOpen}
            style={[styles.sessionIconBtn, { backgroundColor: colors.primary, borderRadius: 8 }]}
            hitSlop={8}
          >
            <Ionicons name="chatbubble-ellipses" size={14} color={colors.primaryForeground} />
          </Pressable>
        </View>
      </View>
      {revealed && (
        <View
          style={[
            styles.revealedKey,
            { backgroundColor: colors.secondary, borderRadius: 8, borderColor: colors.primary + "40" },
          ]}
        >
          <Text style={[styles.revealedKeyText, { color: colors.primary }]} selectable>
            {session.key}
          </Text>
        </View>
      )}
      {!isLast && <View style={[styles.divider, { backgroundColor: colors.border }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 16 },
  card: { padding: 20, gap: 12, borderWidth: 1 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconRing: { width: 34, height: 34, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  cardDesc: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  labelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  label: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  charCount: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  input: { padding: 14, fontSize: 15, fontFamily: "Inter_400Regular", borderWidth: 1 },
  keyInputField: { textAlign: "center", letterSpacing: 3, fontFamily: "Inter_600SemiBold" },
  expiryRow: { flexDirection: "row", gap: 8 },
  expiryBtn: { flex: 1, paddingVertical: 12, alignItems: "center", borderWidth: 1 },
  expiryText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  generateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
  },
  generateBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  keyResult: { gap: 10 },
  keyBox: {
    padding: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    gap: 6,
    flexDirection: "row",
  },
  keyText: { fontSize: 18, fontFamily: "Inter_700Bold", letterSpacing: 2.5 },
  keyHint: { fontSize: 12, fontFamily: "Inter_400Regular", textAlign: "center" },
  keyBtns: { flexDirection: "row", gap: 8 },
  keyBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderWidth: 1,
  },
  keyBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  resetLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 2,
  },
  resetText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  errorText: { fontSize: 12, fontFamily: "Inter_400Regular" },
  hintText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  validateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 14,
    borderWidth: 1,
    marginTop: 4,
  },
  validateBtnText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  sessionList: { gap: 0 },
  sessionRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10 },
  sessionInfo: { flex: 1, gap: 3 },
  sessionName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  sessionMeta: { flexDirection: "row", alignItems: "center", gap: 4 },
  sessionTimer: { fontSize: 11, fontFamily: "Inter_400Regular" },
  sessionActions: { flexDirection: "row", gap: 6, alignItems: "center" },
  sessionIconBtn: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  revealedKey: {
    padding: 12,
    alignItems: "center",
    marginBottom: 8,
    borderWidth: 1,
  },
  revealedKeyText: { fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: 2 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "flex-end",
  },
  modalContent: { margin: 16, padding: 24, gap: 14, marginBottom: 24 },
  modalBtns: { flexDirection: "row", gap: 10, marginTop: 4 },
  modalCancelBtn: { flex: 1, paddingVertical: 14, alignItems: "center" },
  modalCancelText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  modalJoinBtn: { flex: 1, paddingVertical: 14, alignItems: "center" },
  modalJoinText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
