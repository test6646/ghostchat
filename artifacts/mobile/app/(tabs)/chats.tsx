import { Feather } from "@expo/vector-icons";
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
    ? lastMsgDecrypted.length > 45
      ? lastMsgDecrypted.slice(0, 45) + "…"
      : lastMsgDecrypted
    : "No messages yet";

  return (
    <Pressable
      onPress={() => router.push(`/chat/${session.id}`)}
      style={({ pressed }) => [
        styles.chatItem,
        { borderBottomColor: colors.border, opacity: pressed ? 0.8 : 1 },
        expired && { opacity: 0.5 },
      ]}
    >
      <View
        style={[
          styles.avatar,
          {
            backgroundColor: colors.primary + "30",
            borderColor: colors.primary,
            borderRadius: 28,
          },
        ]}
      >
        <Text style={[styles.avatarText, { color: colors.primary }]}>
          {getAvatarInitials(session.displayName ?? "??")}
        </Text>
      </View>
      <View style={styles.chatInfo}>
        <View style={styles.chatTopRow}>
          <Text style={[styles.chatName, { color: colors.foreground }]} numberOfLines={1}>
            {session.displayName ?? "Unknown Chat"}
          </Text>
          <View style={styles.chatMeta}>
            {expired && (
              <View style={[styles.expiredBadge, { backgroundColor: colors.destructive + "20" }]}>
                <Text style={[styles.expiredText, { color: colors.destructive }]}>Expired</Text>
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
            <View style={[styles.ownerBadge, { backgroundColor: colors.primary + "20" }]}>
              <Feather name="key" size={10} color={colors.primary} />
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

export default function ChatsScreen() {
  const colors = useColors();
  const { deviceId, profile } = useApp();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const swipePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -60) router.navigate("/(tabs)/keys");
      },
    }),
  ).current;

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  const { data: sessions, isLoading, refetch } = useQuery({
    queryKey: ["sessions", deviceId],
    queryFn: () => api.listSessions(deviceId),
    enabled: !!deviceId,
    refetchInterval: 5000,
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]} {...swipePan.panHandlers}>
      <View style={[styles.header, { paddingTop: topPadding + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>GhostChat</Text>
        <View style={[styles.lockBadge, { backgroundColor: colors.card, borderRadius: 16, borderColor: colors.border }]}>
          <Feather name="shield" size={12} color={colors.primary} />
          <Text style={[styles.lockBadgeText, { color: colors.primary }]}>Encrypted</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : !sessions || sessions.length === 0 ? (
        <View style={styles.empty}>
          <Feather name="message-circle" size={48} color={colors.muted} />
          <Text style={[styles.emptyTitle, { color: colors.mutedForeground }]}>No chats yet</Text>
          <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
            Go to Keys tab to generate or enter a secret key
          </Text>
        </View>
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(s) => s.id}
          renderItem={({ item }) => <ChatListItem session={item} deviceId={deviceId} />}
          onRefresh={refetch}
          refreshing={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          scrollEnabled={sessions.length > 0}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  lockBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  lockBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 10, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", marginTop: 8 },
  emptyDesc: { fontSize: 13, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
  chatItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  chatInfo: { flex: 1, gap: 4 },
  chatTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  chatName: { fontSize: 15, fontFamily: "Inter_600SemiBold", flex: 1, marginRight: 8 },
  chatMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  expiredBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  expiredText: { fontSize: 9, fontFamily: "Inter_600SemiBold" },
  chatTime: { fontSize: 11, fontFamily: "Inter_400Regular" },
  chatBottomRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  chatPreview: { fontSize: 13, fontFamily: "Inter_400Regular", flex: 1 },
  ownerBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
});
