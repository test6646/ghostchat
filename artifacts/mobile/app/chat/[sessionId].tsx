import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  FlatList,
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
const MAX_LOCATION_PER_SESSION = 5;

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
  const isVoice = message.type === "voice";

  return (
    <View
      style={[
        styles.bubbleWrapper,
        isOwn ? styles.bubbleWrapperOwn : styles.bubbleWrapperOther,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isOwn
            ? { backgroundColor: colors.primary }
            : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
          { borderRadius: 20, borderBottomRightRadius: isOwn ? 4 : 20, borderBottomLeftRadius: isOwn ? 20 : 4 },
        ]}
      >
        {message.type === "location" && (
          <View style={styles.specialRow}>
            <Feather
              name="map-pin"
              size={14}
              color={isOwn ? colors.primaryForeground : colors.primary}
            />
            <Text
              style={[
                styles.specialLabel,
                { color: isOwn ? colors.primaryForeground : colors.primary },
              ]}
            >
              Location Shared
            </Text>
          </View>
        )}
        {message.type === "url" && (
          <View style={styles.specialRow}>
            <Feather
              name="link"
              size={13}
              color={isOwn ? colors.primaryForeground : colors.primary}
            />
            <Text
              style={[
                styles.specialLabel,
                { color: isOwn ? colors.primaryForeground : colors.primary },
              ]}
            >
              Link
            </Text>
          </View>
        )}
        {isVoice && (
          <View style={styles.voiceRow}>
            <Feather
              name="mic"
              size={14}
              color={isOwn ? colors.primaryForeground : colors.primary}
            />
            <Text
              style={[
                styles.specialLabel,
                { color: isOwn ? colors.primaryForeground : colors.primary },
              ]}
            >
              Voice
            </Text>
          </View>
        )}
        {message.type === "image" && (
          <Feather
            name="image"
            size={20}
            color={isOwn ? colors.primaryForeground : colors.primary}
            style={{ marginBottom: 4, alignSelf: "center" }}
          />
        )}
        <Text
          style={[
            styles.bubbleText,
            { color: isOwn ? colors.primaryForeground : colors.foreground },
          ]}
        >
          {decrypted}
        </Text>
        <View style={styles.bubbleFooter}>
          <Feather
            name="lock"
            size={9}
            color={isOwn ? colors.primaryForeground : colors.mutedForeground}
            style={{ opacity: 0.4 }}
          />
          <Text
            style={[
              styles.bubbleTime,
              {
                color: isOwn ? colors.primaryForeground : colors.mutedForeground,
                opacity: 0.65,
              },
            ]}
          >
            {time}
          </Text>
        </View>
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
          Animated.timing(pulseAnim, {
            toValue: 1.18,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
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
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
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

  const handleOver = () => {
    setMyTurn((t) => !t);
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  };

  return (
    <View
      style={[
        styles.wtPanel,
        { backgroundColor: colors.card, borderTopColor: colors.border },
      ]}
    >
      <View style={styles.wtHeader}>
        <Text style={[styles.wtStatus, { color: colors.mutedForeground }]}>
          {isTalking
            ? `TRANSMITTING · ${duration}s`
            : myTurn
              ? "HOLD TO TALK"
              : "LISTENING..."}
        </Text>
        <Pressable onPress={onClose} hitSlop={12}>
          <Feather name="x" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <View style={styles.wtCenter}>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Pressable
            onPressIn={startTalking}
            onPressOut={stopTalking}
            disabled={!myTurn || disabled}
            style={[
              styles.wtBtn,
              {
                backgroundColor: isTalking
                  ? colors.destructive
                  : myTurn && !disabled
                    ? colors.primary
                    : colors.muted,
                borderColor: isTalking
                  ? colors.destructive
                  : colors.primary,
              },
            ]}
          >
            <Feather
              name="mic"
              size={36}
              color={
                isTalking
                  ? "#FFF"
                  : myTurn && !disabled
                    ? colors.primaryForeground
                    : colors.mutedForeground
              }
            />
          </Pressable>
        </Animated.View>
      </View>

      <View style={styles.wtControls}>
        <Pressable
          onPress={handleOver}
          style={[styles.wtControl, { backgroundColor: colors.secondary, borderRadius: colors.radius }]}
        >
          <Feather name="repeat" size={18} color={colors.primary} />
          <Text style={[styles.wtControlLabel, { color: colors.primary }]}>Over</Text>
        </Pressable>
        <Pressable
          onPress={onClose}
          style={[styles.wtControl, { backgroundColor: colors.secondary, borderRadius: colors.radius }]}
        >
          <Feather name="x-circle" size={18} color={colors.destructive} />
          <Text style={[styles.wtControlLabel, { color: colors.destructive }]}>End</Text>
        </Pressable>
      </View>
    </View>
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

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: session } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () => api.getSession(sessionId!),
    enabled: !!sessionId,
    refetchInterval: 10000,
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
    }) =>
      api.sendMessage(sessionId!, { senderDeviceId: deviceId, ...body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["sessions", deviceId] });
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    },
  });

  const sendMsg = useCallback(
    (content: string, type: string, metadata?: Record<string, unknown> | null) => {
      if (!canChat) return;
      const encrypted = encryptMessage(content, session?.key ?? "");
      sendMutation.mutate({ content: encrypted, type, metadata });
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    },
    [sendMutation, session?.key, canChat],
  );

  const handleSendText = () => {
    if (!text.trim() || !canChat) return;
    sendMsg(text.trim(), "text");
    setText("");
  };

  const handleSendUrl = () => {
    if (!urlInput.trim() || !canChat) return;
    if (urlInput.trim().length > MAX_URL_LENGTH) {
      Alert.alert("URL too long", `Maximum ${MAX_URL_LENGTH} characters.`);
      return;
    }
    sendMsg(urlInput.trim(), "url", { url: urlInput.trim() });
    setUrlInput("");
    setShowUrlInput(false);
    setShowActions(false);
  };

  const handleSendLocation = async () => {
    setShowActions(false);
    if (locationCount >= MAX_LOCATION_PER_SESSION) {
      Alert.alert("Limit reached", `Max ${MAX_LOCATION_PER_SESSION} locations per session.`);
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

  const handleSendVoice = (durationSec: number) => {
    sendMsg(`🎙 Voice message (${durationSec}s)`, "voice");
  };

  if (!session) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.background,
            justifyContent: "center",
            alignItems: "center",
          },
        ]}
      >
        <Text style={{ color: colors.mutedForeground }}>Loading...</Text>
      </View>
    );
  }

  const expiresIn = Math.max(0, session.expiresAt - Date.now());
  const hours = Math.floor(expiresIn / 3600000);
  const mins = Math.floor((expiresIn % 3600000) / 60000);
  const timerLabel = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  const timerColor = expiresIn < 3600000 ? colors.destructive : colors.primary;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.header,
          { paddingTop: topPadding + 8, borderBottomColor: colors.border },
        ]}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text
            style={[styles.headerName, { color: colors.foreground }]}
            numberOfLines={1}
          >
            {session.displayName ?? "Chat"}
          </Text>
          <View style={styles.headerMeta}>
            <View
              style={[
                styles.participantBadge,
                {
                  backgroundColor: canChat ? colors.success + "18" : colors.warning + "18",
                },
              ]}
            >
              <View
                style={[
                  styles.participantDot,
                  { backgroundColor: canChat ? colors.success : colors.warning },
                ]}
              />
              <Text
                style={[
                  styles.participantText,
                  { color: canChat ? colors.success : colors.warning },
                ]}
              >
                {participants.length} agent{participants.length !== 1 ? "s" : ""}
              </Text>
            </View>
            <Text style={[styles.dot, { color: colors.border }]}>·</Text>
            <Feather name="clock" size={11} color={timerColor} />
            <Text style={[styles.headerTimer, { color: timerColor }]}>{timerLabel}</Text>
            <Text style={[styles.dot, { color: colors.border }]}>·</Text>
            <Feather name="lock" size={10} color={colors.mutedForeground} />
          </View>
        </View>
        <Pressable
          onPress={() => setWtMode((v) => !v)}
          hitSlop={12}
          style={[
            styles.wtToggle,
            {
              backgroundColor: wtMode ? colors.primary + "25" : "transparent",
              borderRadius: 8,
            },
          ]}
        >
          <Feather
            name="radio"
            size={18}
            color={wtMode ? colors.primary : colors.mutedForeground}
          />
        </Pressable>
        <Pressable
          onPress={() =>
            Alert.alert("Leave Session", "Leave this encrypted session?", [
              { text: "Cancel", style: "cancel" },
              { text: "Leave", style: "destructive", onPress: () => router.back() },
            ])
          }
          hitSlop={12}
        >
          <Feather name="log-out" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      {!canChat && (
        <View
          style={[
            styles.waitingBanner,
            { backgroundColor: colors.warning + "12", borderBottomColor: colors.warning + "40" },
          ]}
        >
          <Feather name="user-plus" size={14} color={colors.warning} />
          <Text style={[styles.waitingText, { color: colors.warning }]}>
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
        contentContainerStyle={[styles.messageList, { paddingBottom: 8 }]}
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: false })
        }
        ListEmptyComponent={
          <View style={styles.emptyChat}>
            <Feather name="lock" size={28} color={colors.muted} />
            <Text style={[styles.emptyChatText, { color: colors.mutedForeground }]}>
              {canChat
                ? "Both agents connected. Start the conversation."
                : "Share your key with another agent to begin."}
            </Text>
          </View>
        }
        scrollEnabled
      />

      {wtMode ? (
        <WalkieTalkiePanel
          onSendVoice={handleSendVoice}
          onClose={() => setWtMode(false)}
          disabled={!canChat}
        />
      ) : (
        <View style={[styles.inputArea, { paddingBottom: bottomPadding + 8 }]}>
          {showUrlInput && (
            <View
              style={[
                styles.urlBar,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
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
              <Text
                style={[
                  styles.urlCount,
                  { color: urlInput.length > MAX_URL_LENGTH - 50 ? colors.warning : colors.mutedForeground },
                ]}
              >
                {urlInput.length}/{MAX_URL_LENGTH}
              </Text>
              <Pressable
                onPress={handleSendUrl}
                style={[
                  styles.urlSendBtn,
                  { backgroundColor: colors.primary, borderRadius: 20 },
                ]}
              >
                <Feather name="send" size={14} color={colors.primaryForeground} />
              </Pressable>
              <Pressable onPress={() => setShowUrlInput(false)} hitSlop={8}>
                <Feather name="x" size={18} color={colors.mutedForeground} />
              </Pressable>
            </View>
          )}

          {showActions && (
            <View
              style={[
                styles.actionsRow,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              {[
                {
                  icon: "link" as const,
                  label: "URL",
                  onPress: () => {
                    setShowUrlInput(true);
                    setShowActions(false);
                  },
                },
                {
                  icon: "map-pin" as const,
                  label: `Location${locationCount > 0 ? ` (${locationCount}/${MAX_LOCATION_PER_SESSION})` : ""}`,
                  onPress: handleSendLocation,
                  disabled: locationCount >= MAX_LOCATION_PER_SESSION,
                },
                {
                  icon: "image" as const,
                  label: `Image (${imageCount}/${MAX_IMAGES_PER_SESSION})`,
                  onPress: handleSendImage,
                  disabled: imageCount >= MAX_IMAGES_PER_SESSION,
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
                      borderRadius: colors.radius,
                      opacity: a.disabled ? 0.4 : 1,
                    },
                  ]}
                >
                  <Feather name={a.icon} size={18} color={colors.primary} />
                  <Text
                    style={[styles.actionLabel, { color: colors.primary }]}
                    numberOfLines={1}
                  >
                    {a.label}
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
              onPress={() => setShowActions(!showActions)}
              disabled={!canChat}
              style={[styles.plusBtn, { opacity: canChat ? 1 : 0.4 }]}
            >
              <Feather
                name={showActions ? "x" : "plus"}
                size={20}
                color={colors.primary}
              />
            </Pressable>
            <TextInput
              style={[styles.msgInput, { color: colors.foreground }]}
              placeholder={canChat ? "Message..." : "Waiting for another agent…"}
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
              <Feather
                name="send"
                size={15}
                color={
                  text.trim() && canChat
                    ? colors.primaryForeground
                    : colors.mutedForeground
                }
              />
            </Pressable>
          </View>
          {text.length > MAX_TEXT_LENGTH - 200 && (
            <Text
              style={[
                styles.charCountHint,
                {
                  color:
                    text.length > MAX_TEXT_LENGTH - 50
                      ? colors.destructive
                      : colors.mutedForeground,
                },
              ]}
            >
              {MAX_TEXT_LENGTH - text.length} characters remaining
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 14,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 2 },
  headerCenter: { flex: 1, gap: 3 },
  headerName: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  headerMeta: { flexDirection: "row", alignItems: "center", gap: 5 },
  participantBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  participantDot: { width: 6, height: 6, borderRadius: 3 },
  participantText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  dot: { fontSize: 12, fontFamily: "Inter_400Regular" },
  headerTimer: { fontSize: 11, fontFamily: "Inter_500Medium" },
  wtToggle: { padding: 6 },
  waitingBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  waitingText: { fontSize: 12, fontFamily: "Inter_500Medium", flex: 1 },
  messageList: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexGrow: 1,
  },
  bubbleWrapper: { marginVertical: 2, flexDirection: "row" },
  bubbleWrapperOwn: { justifyContent: "flex-end" },
  bubbleWrapperOther: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", paddingHorizontal: 14, paddingVertical: 10 },
  specialRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 4,
  },
  voiceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginBottom: 4,
  },
  specialLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  bubbleText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 21,
  },
  bubbleFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 5,
  },
  bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular" },
  emptyChat: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 10,
  },
  emptyChatText: {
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
    padding: 8,
    gap: 8,
    borderWidth: 1,
  },
  urlInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  urlCount: { fontSize: 10, fontFamily: "Inter_400Regular" },
  urlSendBtn: { padding: 8 },
  actionsRow: { flexDirection: "row", gap: 8, padding: 10, borderWidth: 1 },
  actionBtn: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 10 },
  actionLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  plusBtn: { padding: 4, alignSelf: "flex-end", marginBottom: 3 },
  msgInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    paddingVertical: 6,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
  },
  charCountHint: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    textAlign: "right",
    paddingRight: 4,
  },
  wtPanel: {
    borderTopWidth: 1,
    paddingBottom: 20,
    gap: 16,
  },
  wtHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  wtStatus: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  wtCenter: {
    alignItems: "center",
    paddingVertical: 10,
  },
  wtBtn: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
  wtControls: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 20,
  },
  wtControl: {
    flex: 1,
    alignItems: "center",
    gap: 5,
    paddingVertical: 12,
  },
  wtControlLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});
