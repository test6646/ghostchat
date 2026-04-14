import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { type ApiMessage, api } from "@/services/api";
import {
  MAX_IMAGES_PER_SESSION,
  MAX_URL_LENGTH,
  decryptMessage,
  encryptMessage,
} from "@/utils/crypto";

const MAX_TEXT_LENGTH = 2000;
const MAX_LOCATIONS = 5;

function ChatBubble({
  message,
  isOwn,
  sessionKey,
}: {
  message: ApiMessage;
  isOwn: boolean;
  sessionKey: string;
}) {
  const colors = useColors();
  const decrypted = decryptMessage(message.content, sessionKey);
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const typeIcon: Record<string, keyof typeof Ionicons.glyphMap> = {
    location: "location",
    url: "link",
    image: "image",
    voice: "mic",
  };
  const icon = typeIcon[message.type];

  return (
    <View
      style={[
        styles.bubbleWrapper,
        isOwn ? styles.bubbleOwn : styles.bubbleOther,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isOwn
            ? { backgroundColor: colors.primary }
            : {
                backgroundColor: colors.card,
                borderWidth: StyleSheet.hairlineWidth,
                borderColor: colors.border,
              },
          {
            borderRadius: 20,
            borderBottomRightRadius: isOwn ? 4 : 20,
            borderBottomLeftRadius: isOwn ? 20 : 4,
          },
        ]}
      >
        {icon && message.type !== "text" && (
          <View style={styles.typeRow}>
            <Ionicons
              name={icon}
              size={13}
              color={isOwn ? colors.primaryForeground : colors.primary}
              style={{ opacity: 0.9 }}
            />
            <Text
              style={[
                styles.typeLabel,
                { color: isOwn ? colors.primaryForeground : colors.primary },
              ]}
            >
              {message.type.charAt(0).toUpperCase() + message.type.slice(1)}
            </Text>
          </View>
        )}
        <Text
          style={[
            styles.bubbleText,
            { color: isOwn ? colors.primaryForeground : colors.foreground },
          ]}
        >
          {decrypted}
        </Text>
        <Text
          style={[
            styles.bubbleTime,
            { color: isOwn ? colors.primaryForeground : colors.mutedForeground, opacity: 0.55 },
          ]}
        >
          {time}
        </Text>
      </View>
    </View>
  );
}

function WalkieTalkiePanel({
  onSendVoice,
  onClose,
  disabled,
}: {
  onSendVoice: (durationSec: number) => void;
  onClose: () => void;
  disabled: boolean;
}) {
  const colors = useColors();
  const [isTalking, setIsTalking] = useState(false);
  const [myTurn, setMyTurn] = useState(true);
  const [duration, setDuration] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (isTalking) {
      loopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 500, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
        ]),
      );
      loopRef.current.start();
    } else {
      loopRef.current?.stop();
      pulseAnim.setValue(1);
    }
  }, [isTalking, pulseAnim]);

  const startTalking = () => {
    if (!myTurn || disabled) return;
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsTalking(true);
    setDuration(0);
    timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
  };

  const stopTalking = () => {
    if (!myTurn) return;
    setIsTalking(false);
    if (timerRef.current) clearInterval(timerRef.current);
    const dur = duration;
    if (dur > 0) onSendVoice(dur);
    setDuration(0);
  };

  return (
    <View style={[styles.wtPanel, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
      <View style={styles.wtHeader}>
        <Pressable
          onPress={() => {
            setMyTurn((t) => !t);
            if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          }}
          style={[styles.wtSideBtn, { backgroundColor: colors.secondary, borderRadius: 12 }]}
        >
          <Ionicons name="repeat" size={18} color={colors.primary} />
          <Text style={[styles.wtSideBtnText, { color: colors.primary }]}>Over</Text>
        </Pressable>

        <View style={styles.wtCenterCol}>
          <Text
            style={[styles.wtStatus, { color: isTalking ? colors.primary : colors.mutedForeground }]}
          >
            {isTalking ? `TX · ${duration}s` : myTurn ? "HOLD TO TALK" : "LISTENING"}
          </Text>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <Pressable
              onPressIn={startTalking}
              onPressOut={stopTalking}
              disabled={!myTurn || disabled}
              style={[
                styles.wtMicBtn,
                {
                  backgroundColor: isTalking
                    ? colors.destructive
                    : myTurn && !disabled
                      ? colors.primary
                      : colors.muted,
                },
              ]}
            >
              <Ionicons
                name={isTalking ? "stop" : "mic"}
                size={32}
                color={myTurn && !disabled ? colors.primaryForeground : colors.mutedForeground}
              />
            </Pressable>
          </Animated.View>
        </View>

        <Pressable
          onPress={onClose}
          style={[styles.wtSideBtn, { backgroundColor: colors.secondary, borderRadius: 12 }]}
        >
          <Ionicons name="close-circle" size={18} color={colors.destructive} />
          <Text style={[styles.wtSideBtnText, { color: colors.destructive }]}>End</Text>
        </Pressable>
      </View>
    </View>
  );
}

function KeyModal({
  visible,
  onClose,
  sessionKey,
  colors,
}: {
  visible: boolean;
  onClose: () => void;
  sessionKey: string;
  colors: ReturnType<typeof import("@/hooks/useColors").useColors>;
}) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    await Clipboard.setStringAsync(sessionKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={styles.keyModalOverlay} onPress={onClose}>
        <Pressable style={[styles.keyModalBox, { backgroundColor: colors.card, borderRadius: colors.radius, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.keyModalHeader}>
            <Ionicons name="key" size={16} color={colors.primary} />
            <Text style={[styles.keyModalTitle, { color: colors.foreground }]}>Session Key</Text>
          </View>
          <Text style={[styles.keyModalHint, { color: colors.mutedForeground }]}>
            Share this key with your contact to let them join the session.
          </Text>
          <View style={[styles.keyDisplay, { backgroundColor: colors.secondary, borderRadius: 10, borderColor: colors.primary + "50" }]}>
            <Text style={[styles.keyDisplayText, { color: colors.primary }]} selectable>
              {sessionKey}
            </Text>
          </View>
          <Pressable
            onPress={handleCopy}
            style={[styles.keyModalCopyBtn, { backgroundColor: copied ? colors.success + "20" : colors.primary, borderRadius: 10 }]}
          >
            <Ionicons name={copied ? "checkmark" : "copy-outline"} size={16} color={copied ? colors.success : colors.primaryForeground} />
            <Text style={[styles.keyModalCopyText, { color: copied ? colors.success : colors.primaryForeground }]}>
              {copied ? "Copied!" : "Copy Key"}
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export default function ChatScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deviceId } = useApp();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const queryClient = useQueryClient();
  const flatListRef = useRef<FlatList>(null);

  const [text, setText] = useState("");
  const [showActions, setShowActions] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [wtMode, setWtMode] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: session } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () => api.getSession(sessionId!),
    enabled: !!sessionId,
    refetchInterval: 15000,
  });

  const { data: participants = [] } = useQuery({
    queryKey: ["participants", sessionId],
    queryFn: () => api.getParticipants(sessionId!),
    enabled: !!sessionId,
    refetchInterval: 4000,
  });

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", sessionId],
    queryFn: () => api.listMessages(sessionId!),
    enabled: !!sessionId,
    refetchInterval: 3000,
  });

  const canChat = participants.length >= 2;
  const imageCount = messages.filter((m) => m.type === "image").length;
  const locationCount = messages.filter((m) => m.type === "location").length;

  const sendMutation = useMutation({
    mutationFn: (body: {
      content: string;
      type: string;
      metadata?: Record<string, unknown> | null;
    }) => api.sendMessage(sessionId!, { senderDeviceId: deviceId, ...body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["sessions", deviceId] });
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
    },
  });

  const sendMsg = useCallback(
    (content: string, type: string, metadata?: Record<string, unknown> | null) => {
      if (!canChat || !session?.key) return;
      const encrypted = encryptMessage(content, session.key);
      sendMutation.mutate({ content: encrypted, type, metadata });
      if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    },
    [sendMutation, session?.key, canChat],
  );

  const handleSendText = () => {
    if (!text.trim() || !canChat) return;
    sendMsg(text.trim(), "text");
    setText("");
    Keyboard.dismiss();
  };

  const handleSendUrl = () => {
    if (!urlInput.trim() || !canChat) return;
    if (urlInput.trim().length > MAX_URL_LENGTH) {
      Alert.alert("URL too long", `Max ${MAX_URL_LENGTH} characters.`);
      return;
    }
    sendMsg(urlInput.trim(), "url", { url: urlInput.trim() });
    setUrlInput("");
    setShowUrlInput(false);
    setShowActions(false);
  };

  const handleSendLocation = async () => {
    setShowActions(false);
    if (locationCount >= MAX_LOCATIONS) {
      Alert.alert("Limit reached", `Max ${MAX_LOCATIONS} locations per session.`);
      return;
    }
    try {
      if (Platform.OS === "web") {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            sendMsg("Location shared", "location", {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            }),
          () => Alert.alert("Error", "Could not get location"),
        );
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission Denied", "Location access required");
          return;
        }
        const loc = await Location.getCurrentPositionAsync({});
        sendMsg("Location shared", "location", {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
      }
    } catch {
      Alert.alert("Error", "Could not get location");
    }
  };

  const handleSendImage = async () => {
    setShowActions(false);
    if (imageCount >= MAX_IMAGES_PER_SESSION) {
      Alert.alert("Limit reached", `Max ${MAX_IMAGES_PER_SESSION} images per session.`);
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.5,
      });
      if (!result.canceled && result.assets[0]) {
        sendMsg("[Image shared]", "image", { imageUri: result.assets[0].uri });
      }
    } catch {
      Alert.alert("Error", "Could not pick image");
    }
  };

  if (!session) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_400Regular" }}>Loading…</Text>
      </View>
    );
  }

  const expiresIn = Math.max(0, session.expiresAt - Date.now());
  const hours = Math.floor(expiresIn / 3600000);
  const mins = Math.floor((expiresIn % 3600000) / 60000);
  const timerLabel = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  const timerColor = expiresIn < 3600000 ? colors.destructive : colors.mutedForeground;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 8, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn}>
          <Ionicons name="chevron-back" size={26} color={colors.foreground} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerName, { color: colors.foreground }]} numberOfLines={1}>
            {session.displayName ?? "Chat"}
          </Text>
          <View style={styles.headerMeta}>
            <View
              style={[
                styles.agentBadge,
                { backgroundColor: canChat ? colors.success + "18" : colors.warning + "18" },
              ]}
            >
              <View
                style={[
                  styles.agentDot,
                  { backgroundColor: canChat ? colors.success : colors.warning },
                ]}
              />
              <Text
                style={[
                  styles.agentText,
                  { color: canChat ? colors.success : colors.warning },
                ]}
              >
                {participants.length} agent{participants.length !== 1 ? "s" : ""}
              </Text>
            </View>
            <Text style={[styles.sep, { color: colors.border }]}>·</Text>
            <Ionicons name="time-outline" size={11} color={timerColor} />
            <Text style={[styles.timerText, { color: timerColor }]}>{timerLabel}</Text>
          </View>
        </View>

        <Pressable
          onPress={() => setShowKeyModal(true)}
          hitSlop={10}
          style={[styles.headerBtn, { backgroundColor: colors.secondary, borderRadius: 8 }]}
        >
          <Ionicons name="key-outline" size={17} color={colors.primary} />
        </Pressable>
        <Pressable
          onPress={() => setWtMode((v) => !v)}
          hitSlop={10}
          style={[
            styles.headerBtn,
            { backgroundColor: wtMode ? colors.primary + "22" : colors.secondary, borderRadius: 8 },
          ]}
        >
          <Ionicons name="radio" size={17} color={wtMode ? colors.primary : colors.mutedForeground} />
        </Pressable>
      </View>

      {!canChat && (
        <View
          style={[
            styles.waitBanner,
            { backgroundColor: colors.warning + "10", borderBottomColor: colors.warning + "30" },
          ]}
        >
          <Ionicons name="person-add-outline" size={14} color={colors.warning} />
          <Text style={[styles.waitText, { color: colors.warning }]}>
            Waiting for another agent to join with your key…
          </Text>
        </View>
      )}

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => (
          <ChatBubble
            message={item}
            isOwn={item.senderDeviceId === deviceId}
            sessionKey={session.key}
          />
        )}
        contentContainerStyle={[styles.messageList, { paddingBottom: 8, flexGrow: 1 }]}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyMsg}>
            <Ionicons name="lock-closed" size={28} color={colors.muted} />
            <Text style={[styles.emptyMsgText, { color: colors.mutedForeground }]}>
              {canChat
                ? "Both agents connected. Start the conversation."
                : "Share your key with another agent to begin."}
            </Text>
          </View>
        }
      />

      {wtMode ? (
        <WalkieTalkiePanel
          onSendVoice={(dur) => sendMsg(`Voice message · ${dur}s`, "voice")}
          onClose={() => setWtMode(false)}
          disabled={!canChat}
        />
      ) : (
        <View style={[styles.inputArea, { paddingBottom: bottomPadding + 10 }]}>
          {showUrlInput && (
            <View
              style={[
                styles.urlBar,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: 14,
                },
              ]}
            >
              <TextInput
                style={[styles.urlInput, { color: colors.foreground }]}
                placeholder="https://..."
                placeholderTextColor={colors.mutedForeground}
                value={urlInput}
                onChangeText={setUrlInput}
                keyboardType="url"
                autoFocus
                maxLength={MAX_URL_LENGTH}
              />
              <Pressable
                onPress={handleSendUrl}
                style={[styles.urlSendBtn, { backgroundColor: colors.primary, borderRadius: 10 }]}
              >
                <Ionicons name="send" size={14} color={colors.primaryForeground} />
              </Pressable>
              <Pressable onPress={() => setShowUrlInput(false)} hitSlop={10}>
                <Ionicons name="close" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>
          )}

          {showActions && (
            <View
              style={[
                styles.actionsBar,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: 16,
                },
              ]}
            >
              {[
                {
                  icon: "link" as const,
                  label: "URL",
                  onPress: () => { setShowUrlInput(true); setShowActions(false); },
                  disabled: false,
                  count: "",
                },
                {
                  icon: "location-outline" as const,
                  label: "Location",
                  onPress: handleSendLocation,
                  disabled: locationCount >= MAX_LOCATIONS,
                  count: locationCount > 0 ? `${locationCount}/${MAX_LOCATIONS}` : "",
                },
                {
                  icon: "image-outline" as const,
                  label: "Image",
                  onPress: handleSendImage,
                  disabled: imageCount >= MAX_IMAGES_PER_SESSION,
                  count: `${imageCount}/${MAX_IMAGES_PER_SESSION}`,
                },
              ].map((a) => (
                <Pressable
                  key={a.label}
                  onPress={a.onPress}
                  disabled={a.disabled}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: colors.secondary,
                      borderRadius: 12,
                      opacity: a.disabled ? 0.4 : 1,
                    },
                  ]}
                >
                  <Ionicons name={a.icon} size={20} color={colors.primary} />
                  <Text style={[styles.actionLabel, { color: colors.primary }]}>
                    {a.label}{a.count ? ` (${a.count})` : ""}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderRadius: 32,
              },
            ]}
          >
            <Pressable
              onPress={() => { setShowActions(!showActions); Keyboard.dismiss(); }}
              disabled={!canChat}
              style={[styles.inputSideBtn, { opacity: canChat ? 1 : 0.35 }]}
            >
              <Ionicons
                name={showActions ? "close" : "add"}
                size={22}
                color={colors.primary}
              />
            </Pressable>

            <TextInput
              style={[styles.msgInput, { color: colors.foreground }]}
              placeholder={canChat ? "Message…" : "Waiting for another agent…"}
              placeholderTextColor={colors.mutedForeground}
              value={text}
              onChangeText={setText}
              onSubmitEditing={handleSendText}
              returnKeyType="send"
              multiline
              maxLength={MAX_TEXT_LENGTH}
              editable={canChat}
            />

            <Pressable
              onPress={handleSendText}
              disabled={!text.trim() || !canChat}
              style={[
                styles.sendBtn,
                {
                  backgroundColor:
                    text.trim() && canChat ? colors.primary : colors.secondary,
                },
              ]}
            >
              <Ionicons
                name="send"
                size={15}
                color={
                  text.trim() && canChat ? colors.primaryForeground : colors.mutedForeground
                }
              />
            </Pressable>
          </View>

          {text.length > MAX_TEXT_LENGTH - 200 && (
            <Text
              style={[
                styles.charHint,
                {
                  color:
                    text.length > MAX_TEXT_LENGTH - 50
                      ? colors.destructive
                      : colors.mutedForeground,
                },
              ]}
            >
              {MAX_TEXT_LENGTH - text.length} left
            </Text>
          )}
        </View>
      )}

      <KeyModal
        visible={showKeyModal}
        onClose={() => setShowKeyModal(false)}
        sessionKey={session.key}
        colors={colors}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 10,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerBtn: { padding: 6 },
  headerCenter: { flex: 1, gap: 3, paddingHorizontal: 2 },
  headerName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  headerMeta: { flexDirection: "row", alignItems: "center", gap: 5 },
  agentBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  agentDot: { width: 6, height: 6, borderRadius: 3 },
  agentText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  sep: { fontSize: 12 },
  timerText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  waitBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  waitText: { fontSize: 12, fontFamily: "Inter_400Regular", flex: 1 },
  messageList: { paddingVertical: 10, paddingHorizontal: 12 },
  bubbleWrapper: { marginVertical: 2, flexDirection: "row" },
  bubbleOwn: { justifyContent: "flex-end" },
  bubbleOther: { justifyContent: "flex-start" },
  bubble: { maxWidth: "80%", paddingHorizontal: 14, paddingVertical: 10, gap: 3 },
  typeRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  typeLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", letterSpacing: 0.5 },
  bubbleText: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 21 },
  bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular", textAlign: "right" },
  emptyMsg: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 12,
  },
  emptyMsgText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  inputArea: { paddingHorizontal: 12, paddingTop: 8, gap: 8 },
  urlBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    borderWidth: 1,
  },
  urlInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular", paddingVertical: 4 },
  urlSendBtn: { padding: 8 },
  actionsBar: {
    flexDirection: "row",
    gap: 8,
    padding: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: { flex: 1, alignItems: "center", gap: 5, paddingVertical: 12 },
  actionLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 5,
    paddingLeft: 6,
    paddingRight: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  inputSideBtn: { padding: 6 },
  msgInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    paddingVertical: 7,
    paddingHorizontal: 4,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  charHint: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "right", paddingRight: 4 },
  wtPanel: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 16, paddingHorizontal: 20 },
  wtHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 16 },
  wtSideBtn: { alignItems: "center", gap: 4, paddingVertical: 10, paddingHorizontal: 16 },
  wtSideBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  wtCenterCol: { flex: 1, alignItems: "center", gap: 8 },
  wtStatus: { fontSize: 11, fontFamily: "Inter_600SemiBold", letterSpacing: 2 },
  wtMicBtn: {
    width: 90,
    height: 90,
    borderRadius: 45,
    alignItems: "center",
    justifyContent: "center",
  },
  keyModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  keyModalBox: {
    width: "100%",
    maxWidth: 360,
    padding: 24,
    gap: 14,
    borderWidth: 1,
  },
  keyModalHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  keyModalTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  keyModalHint: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 18 },
  keyDisplay: {
    padding: 18,
    alignItems: "center",
    borderWidth: 1.5,
  },
  keyDisplayText: { fontSize: 20, fontFamily: "Inter_700Bold", letterSpacing: 2.5 },
  keyModalCopyBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
  },
  keyModalCopyText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
});
