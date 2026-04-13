import { Feather } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import {
  Alert,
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
import { decryptMessage, encryptMessage, formatRelativeTime } from "@/utils/crypto";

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
  const time = new Date(message.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <View style={[styles.bubbleWrapper, isOwn ? styles.bubbleWrapperOwn : styles.bubbleWrapperOther]}>
      <View
        style={[
          styles.bubble,
          isOwn
            ? { backgroundColor: colors.primary }
            : { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
          { borderRadius: colors.radius },
        ]}
      >
        {message.type === "location" && (
          <View style={styles.specialRow}>
            <Feather name="map-pin" size={14} color={isOwn ? colors.primaryForeground : colors.primary} />
            <Text style={[styles.specialLabel, { color: isOwn ? colors.primaryForeground : colors.primary }]}>
              Location Shared
            </Text>
          </View>
        )}
        {message.type === "url" && (
          <Feather name="link" size={12} color={isOwn ? colors.primaryForeground : colors.primary} style={{ marginBottom: 2 }} />
        )}
        {message.type === "reminder" && (
          <View style={styles.specialRow}>
            <Feather name="bell" size={12} color={isOwn ? colors.primaryForeground : colors.warning} />
            <Text style={[styles.reminderLabel, { color: isOwn ? colors.primaryForeground : colors.warning }]}>Reminder</Text>
          </View>
        )}
        {message.type === "image" && (
          <Feather name="image" size={20} color={isOwn ? colors.primaryForeground : colors.primary} style={{ marginBottom: 4, alignSelf: "center" }} />
        )}
        <Text style={[styles.bubbleText, { color: isOwn ? colors.primaryForeground : colors.foreground }]}>
          {decrypted}
        </Text>
        <View style={styles.bubbleFooter}>
          <Feather name="lock" size={9} color={isOwn ? colors.primaryForeground : colors.mutedForeground} style={{ opacity: 0.5 }} />
          <Text style={[styles.bubbleTime, { color: isOwn ? colors.primaryForeground : colors.mutedForeground }]}>
            {time}
          </Text>
        </View>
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

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const { data: session } = useQuery({
    queryKey: ["session", sessionId],
    queryFn: () => api.getSession(sessionId!),
    enabled: !!sessionId,
  });

  const { data: messages = [] } = useQuery({
    queryKey: ["messages", sessionId],
    queryFn: () => api.listMessages(sessionId!),
    enabled: !!sessionId,
    refetchInterval: 3000,
  });

  const sendMutation = useMutation({
    mutationFn: (body: { content: string; type: string; metadata?: Record<string, unknown> | null }) =>
      api.sendMessage(sessionId!, { senderDeviceId: deviceId, ...body }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["messages", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["sessions", deviceId] });
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    },
  });

  const sendMsg = useCallback(
    (content: string, type: string, metadata?: Record<string, unknown> | null) => {
      const encrypted = encryptMessage(content, session?.key ?? "");
      sendMutation.mutate({ content: encrypted, type, metadata });
      if (Platform.OS !== "web") {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    },
    [sendMutation, session?.key],
  );

  const handleSendText = () => {
    if (!text.trim()) return;
    sendMsg(text.trim(), "text");
    setText("");
  };

  const handleSendUrl = () => {
    if (!urlInput.trim()) return;
    sendMsg(urlInput.trim(), "url", { url: urlInput.trim() });
    setUrlInput("");
    setShowUrlInput(false);
    setShowActions(false);
  };

  const handleSendLocation = async () => {
    setShowActions(false);
    try {
      if (Platform.OS === "web") {
        navigator.geolocation.getCurrentPosition(
          (pos) => sendMsg("Location shared", "location", { latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
          () => Alert.alert("Error", "Could not get location"),
        );
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") { Alert.alert("Permission Denied", "Location access required"); return; }
        const loc = await Location.getCurrentPositionAsync({});
        sendMsg("Location shared", "location", { latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      }
    } catch { Alert.alert("Error", "Could not get location"); }
  };

  const handleSendImage = async () => {
    setShowActions(false);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.5 });
      if (!result.canceled && result.assets[0]) {
        sendMsg("[Image shared]", "image", { imageUri: result.assets[0].uri });
      }
    } catch { Alert.alert("Error", "Could not pick image"); }
  };

  if (!session) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: "center", alignItems: "center" }]}>
        <Text style={{ color: colors.mutedForeground }}>Loading...</Text>
      </View>
    );
  }

  const expiresIn = Math.max(0, session.expiresAt - Date.now());
  const hours = Math.floor(expiresIn / 3600000);
  const mins = Math.floor((expiresIn % 3600000) / 60000);
  const timerLabel = hours > 0 ? `${hours}h ${mins}m left` : `${mins}m left`;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 8, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerName, { color: colors.foreground }]} numberOfLines={1}>
            {session.displayName ?? "Chat"}
          </Text>
          <View style={styles.headerMeta}>
            <Feather name="clock" size={11} color={expiresIn < 3600000 ? colors.destructive : colors.primary} />
            <Text style={[styles.headerTimer, { color: expiresIn < 3600000 ? colors.destructive : colors.primary }]}>
              {timerLabel}
            </Text>
            <Feather name="lock" size={11} color={colors.mutedForeground} />
            <Text style={[styles.headerEncrypted, { color: colors.mutedForeground }]}>E2E</Text>
          </View>
        </View>
        <Pressable
          onPress={() => Alert.alert("End Session", "Leave this encrypted session?", [
            { text: "Cancel", style: "cancel" },
            { text: "Leave", style: "destructive", onPress: () => router.back() },
          ])}
          hitSlop={12}
        >
          <Feather name="log-out" size={18} color={colors.mutedForeground} />
        </Pressable>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => (
          <ChatBubble message={item} isOwn={item.senderDeviceId === deviceId} sessionKey={session.key} />
        )}
        contentContainerStyle={[styles.messageList, { paddingBottom: 8 }]}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={
          <View style={styles.emptyChat}>
            <Feather name="lock" size={28} color={colors.muted} />
            <Text style={[styles.emptyChatText, { color: colors.mutedForeground }]}>
              End-to-end encrypted. Start the conversation.
            </Text>
          </View>
        }
        scrollEnabled={!!messages.length}
      />

      <View style={[styles.inputArea, { paddingBottom: bottomPadding + 8 }]}>
        {showUrlInput && (
          <View style={[styles.urlBar, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
            <TextInput
              style={[styles.urlInput, { color: colors.foreground }]}
              placeholder="https://..."
              placeholderTextColor={colors.mutedForeground}
              value={urlInput}
              onChangeText={setUrlInput}
              keyboardType="url"
              autoFocus
            />
            <Pressable onPress={handleSendUrl} style={[styles.urlSendBtn, { backgroundColor: colors.primary, borderRadius: colors.radius }]}>
              <Feather name="send" size={14} color={colors.primaryForeground} />
            </Pressable>
            <Pressable onPress={() => setShowUrlInput(false)}>
              <Feather name="x" size={18} color={colors.mutedForeground} />
            </Pressable>
          </View>
        )}

        {showActions && (
          <View style={[styles.actionsRow, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
            {[
              { icon: "link" as const, label: "URL", onPress: () => { setShowUrlInput(true); setShowActions(false); } },
              { icon: "map-pin" as const, label: "Location", onPress: handleSendLocation },
              { icon: "image" as const, label: "Image", onPress: handleSendImage },
            ].map((a) => (
              <Pressable key={a.label} onPress={a.onPress} style={[styles.actionBtn, { backgroundColor: colors.secondary, borderRadius: colors.radius }]}>
                <Feather name={a.icon} size={18} color={colors.primary} />
                <Text style={[styles.actionLabel, { color: colors.primary }]}>{a.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          <Pressable onPress={() => setShowActions(!showActions)} style={styles.plusBtn}>
            <Feather name={showActions ? "x" : "plus"} size={20} color={colors.primary} />
          </Pressable>
          <TextInput
            style={[styles.msgInput, { color: colors.foreground }]}
            placeholder="Message..."
            placeholderTextColor={colors.mutedForeground}
            value={text}
            onChangeText={setText}
            onSubmitEditing={handleSendText}
            returnKeyType="send"
            multiline
            maxLength={2000}
          />
          <Pressable
            onPress={handleSendText}
            disabled={!text.trim()}
            style={[
              styles.sendBtn,
              { backgroundColor: text.trim() ? colors.primary : colors.secondary, borderRadius: colors.radius },
            ]}
          >
            <Feather name="send" size={15} color={text.trim() ? colors.primaryForeground : colors.mutedForeground} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 2, marginTop: 2 },
  headerCenter: { flex: 1, gap: 3 },
  headerName: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  headerMeta: { flexDirection: "row", alignItems: "center", gap: 5 },
  headerTimer: { fontSize: 11, fontFamily: "Inter_500Medium" },
  headerEncrypted: { fontSize: 11, fontFamily: "Inter_400Regular" },
  messageList: { paddingVertical: 12, paddingHorizontal: 12, flexGrow: 1 },
  bubbleWrapper: { marginVertical: 2, flexDirection: "row" },
  bubbleWrapperOwn: { justifyContent: "flex-end" },
  bubbleWrapperOther: { justifyContent: "flex-start" },
  bubble: { maxWidth: "78%", paddingHorizontal: 14, paddingVertical: 10 },
  specialRow: { flexDirection: "row", alignItems: "center", gap: 5, marginBottom: 4 },
  specialLabel: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  reminderLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  bubbleText: { fontSize: 15, fontFamily: "Inter_400Regular", lineHeight: 21 },
  bubbleFooter: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  bubbleTime: { fontSize: 10, fontFamily: "Inter_400Regular", opacity: 0.7 },
  emptyChat: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 10 },
  emptyChatText: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", paddingHorizontal: 40 },
  inputArea: { paddingHorizontal: 12, paddingTop: 8, gap: 8 },
  urlBar: { flexDirection: "row", alignItems: "center", padding: 8, gap: 8, borderWidth: 1 },
  urlInput: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  urlSendBtn: { padding: 8 },
  actionsRow: { flexDirection: "row", gap: 8, padding: 10, borderWidth: 1 },
  actionBtn: { flex: 1, alignItems: "center", gap: 4, paddingVertical: 10 },
  actionLabel: { fontSize: 10, fontFamily: "Inter_600SemiBold" },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 8, borderWidth: 1 },
  plusBtn: { padding: 4, alignSelf: "flex-end", marginBottom: 2 },
  msgInput: { flex: 1, fontSize: 15, fontFamily: "Inter_400Regular", maxHeight: 100, paddingVertical: 4 },
  sendBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
});
