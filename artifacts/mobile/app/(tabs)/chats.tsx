import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import React, { useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useApp } from "@/context/AppContext";
import { useColors } from "@/hooks/useColors";
import { type ApiSessionSummary, api } from "@/services/api";
import {
  decryptMessage,
  formatRelativeTime,
  getAvatarInitials,
  isSessionExpired,
} from "@/utils/crypto";

function ChatListItem({
  session,
  deviceId,
}: {
  session: ApiSessionSummary;
  deviceId: string;
}) {
  const colors = useColors();
  const router = useRouter();
  const isOwner = session.createdByDevice === deviceId;
  const expired = isSessionExpired(session.expiresAt);

  const lastMsgDecrypted = session.lastMessage
    ? decryptMessage(session.lastMessage, session.key)
    : null;
  const preview = lastMsgDecrypted
    ? lastMsgDecrypted.length > 48
      ? lastMsgDecrypted.slice(0, 48) + "…"
      : lastMsgDecrypted
    : "No messages yet";

  const expiresIn = Math.max(0, session.expiresAt - Date.now());
  const hours = Math.floor(expiresIn / 3600000);
  const mins = Math.floor((expiresIn % 3600000) / 60000);
  const timer = hours > 0 ? `${hours}h` : `${mins}m`;

  return (
    <Pressable
      onPress={() => router.push(`/chat/${session.id}`)}
      style={({ pressed }) => [
        styles.chatItem,
        { borderBottomColor: colors.border, opacity: pressed ? 0.75 : expired ? 0.45 : 1 },
      ]}
    >
      <View
        style={[
          styles.avatar,
          { backgroundColor: colors.primary + "22", borderColor: colors.primary + "55", borderRadius: 28 },
        ]}
      >
        <Text style={[styles.avatarText, { color: colors.primary }]}>
          {getAvatarInitials(session.displayName ?? "??")}
        </Text>
      </View>
      <View style={styles.chatInfo}>
        <View style={styles.chatTopRow}>
          <Text style={[styles.chatName, { color: colors.foreground }]} numberOfLines={1}>
            {session.displayName ?? "Untitled Chat"}
          </Text>
          <View style={styles.chatMetaRow}>
            {expired ? (
              <View style={[styles.pill, { backgroundColor: colors.destructive + "22" }]}>
                <Text style={[styles.pillText, { color: colors.destructive }]}>Expired</Text>
              </View>
            ) : (
              <View style={styles.timerRow}>
                <Ionicons name="time-outline" size={11} color={colors.mutedForeground} />
                <Text style={[styles.timerText, { color: colors.mutedForeground }]}>{timer}</Text>
              </View>
            )}
            {session.lastMessageAt && (
              <Text style={[styles.chatTime, { color: colors.mutedForeground }]}>
                {formatRelativeTime(session.lastMessageAt)}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.chatBottomRow}>
          <Text style={[styles.chatPreview, { color: colors.mutedForeground }]} numberOfLines={1}>
            {preview}
          </Text>
          {isOwner && (
            <View style={[styles.ownerDot, { backgroundColor: colors.primary + "30" }]}>
              <Ionicons name="key" size={10} color={colors.primary} />
            </View>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.border} />
    </Pressable>
  );
}

export default function ChatsScreen() {
  const colors = useColors();
  const { deviceId } = useApp();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const swipePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60) router.navigate("/(tabs)/keys");
      },
    }),
  ).current;

  const { data: sessions, isLoading, refetch } = useQuery({
    queryKey: ["sessions", deviceId],
    queryFn: () => api.listSessions(deviceId),
    enabled: !!deviceId,
    refetchInterval: 5000,
  });

  return (
    <View
      style={[styles.container, { backgroundColor: colors.background }]}
      {...swipePan.panHandlers}
    >
      <View
        style={[
          styles.topBar,
          { paddingTop: topPadding + 10, borderBottomColor: colors.border },
        ]}
      >
        <View style={styles.topBarLeft}>
          <View style={[styles.encryptedBadge, { backgroundColor: colors.primary + "15", borderRadius: 12 }]}>
            <Ionicons name="shield-checkmark" size={13} color={colors.primary} />
            <Text style={[styles.encryptedText, { color: colors.primary }]}>E2E Encrypted</Text>
          </View>
        </View>
        <Pressable
          onPress={() => router.navigate("/(tabs)/keys")}
          style={[styles.newChatBtn, { backgroundColor: colors.primary + "18", borderRadius: 20 }]}
          hitSlop={8}
        >
          <Ionicons name="add" size={20} color={colors.primary} />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : !sessions || sessions.length === 0 ? (
        <View style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.card, borderRadius: 40 }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={36} color={colors.muted} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No chats yet</Text>
          <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
            Generate a key or enter one from a contact to start a secure session.
          </Text>
          <Pressable
            onPress={() => router.navigate("/(tabs)/keys")}
            style={[styles.emptyAction, { backgroundColor: colors.primary, borderRadius: 24 }]}
          >
            <Ionicons name="key" size={16} color={colors.primaryForeground} />
            <Text style={[styles.emptyActionText, { color: colors.primaryForeground }]}>
              Go to Keys
            </Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <ChatListItem session={item} deviceId={deviceId} />}
          onRefresh={refetch}
          refreshing={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 100 }}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    paddingHorizontal: 20,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  topBarLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  encryptedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  encryptedText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  newChatBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 18, fontFamily: "Inter_600SemiBold" },
  emptyDesc: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  emptyAction: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 4,
  },
  emptyActionText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  chatItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  avatarText: { fontSize: 17, fontFamily: "Inter_700Bold" },
  chatInfo: { flex: 1, gap: 4 },
  chatTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  chatName: { fontSize: 15, fontFamily: "Inter_600SemiBold", flex: 1 },
  chatMetaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  timerRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  timerText: { fontSize: 11, fontFamily: "Inter_400Regular" },
  pill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  pillText: { fontSize: 9, fontFamily: "Inter_600SemiBold" },
  chatTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  chatBottomRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  chatPreview: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  ownerDot: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
});
