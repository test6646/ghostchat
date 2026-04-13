import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ChatBubble } from "@/components/ChatBubble";
import { MessageInput } from "@/components/MessageInput";
import { ModalInput } from "@/components/ModalInput";
import { ReminderModal } from "@/components/ReminderModal";
import { SessionTimer } from "@/components/SessionTimer";
import { useChat } from "@/context/ChatContext";
import { useColors } from "@/hooks/useColors";
import type { ChatMessage } from "@/types/chat";
import { decryptMessage } from "@/utils/crypto";

export default function ChatScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, sendMessage, endSession, remainingImages } = useChat();
  const flatListRef = useRef<FlatList>(null);

  const [showUrlModal, setShowUrlModal] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 : insets.bottom;

  const handleSendText = useCallback(
    (text: string) => {
      sendMessage("text", text);
    },
    [sendMessage],
  );

  const handleSendUrl = useCallback(
    (url: string) => {
      sendMessage("url", url, { url });
    },
    [sendMessage],
  );

  const handleSendLocation = useCallback(async () => {
    try {
      if (Platform.OS === "web") {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            sendMessage("location", "Location shared", {
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
            });
          },
          () => Alert.alert("Error", "Could not get location"),
        );
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission Denied", "Location access is required");
          return;
        }
        const loc = await Location.getCurrentPositionAsync({});
        sendMessage("location", "Location shared", {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch {
      Alert.alert("Error", "Could not get location");
    }
  }, [sendMessage]);

  const handleSendImage = useCallback(async () => {
    if (remainingImages <= 0) {
      Alert.alert("Limit Reached", "Maximum 3 images per session");
      return;
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.5,
        allowsEditing: true,
      });
      if (!result.canceled && result.assets[0]) {
        sendMessage("image", "Image shared", { imageUri: result.assets[0].uri });
        if (Platform.OS !== "web") {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    } catch {
      Alert.alert("Error", "Could not pick image");
    }
  }, [sendMessage, remainingImages]);

  const handleSendReminder = useCallback(
    (text: string, delayMinutes: number) => {
      const reminderTime = Date.now() + delayMinutes * 60000;
      sendMessage("reminder", text, { reminderTime, reminderText: text });
    },
    [sendMessage],
  );

  if (!session) {
    router.replace("/");
    return null;
  }

  const deviceId = "local";

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isOwn = item.senderId === deviceId || session.isCreator;
    return <ChatBubble message={item} isOwn={isOwn} sessionKey={session.key} />;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 8, borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => {
            Alert.alert("End Session", "This will permanently end the chat session.", [
              { text: "Cancel", style: "cancel" },
              {
                text: "End",
                style: "destructive",
                onPress: () => {
                  endSession();
                  router.replace("/");
                },
              },
            ]);
          }}
          style={styles.headerBtn}
        >
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Encrypted Chat</Text>
          <SessionTimer createdAt={session.createdAt} expiryMs={session.expiryMs} />
        </View>

        <Pressable onPress={() => router.push("/walkie-talkie")} style={styles.headerBtn}>
          <Feather name="radio" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <FlatList
        ref={flatListRef}
        data={session.messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={[styles.messageList, { paddingBottom: 8 }]}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Feather name="lock" size={32} color={colors.muted} />
            <Text style={[styles.emptyTitle, { color: colors.mutedForeground }]}>
              End-to-End Encrypted
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Messages are encrypted on your device. Start a conversation.
            </Text>
          </View>
        }
        scrollEnabled={session.messages.length > 0}
      />

      <View style={{ paddingBottom: bottomPadding }}>
        <MessageInput
          onSendText={handleSendText}
          onSendUrl={() => setShowUrlModal(true)}
          onSendLocation={handleSendLocation}
          onSendImage={handleSendImage}
          onSendReminder={() => setShowReminderModal(true)}
          remainingImages={remainingImages}
        />
      </View>

      <ModalInput
        visible={showUrlModal}
        onClose={() => setShowUrlModal(false)}
        onSubmit={handleSendUrl}
        title="Share URL"
        placeholder="https://..."
        icon="link"
        keyboardType="url"
      />

      <ReminderModal
        visible={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        onSubmit={handleSendReminder}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    gap: 8,
  },
  headerBtn: {
    padding: 4,
    marginTop: 4,
  },
  headerCenter: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  headerTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  messageList: {
    paddingTop: 12,
    flexGrow: 1,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    marginTop: 8,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    paddingHorizontal: 40,
  },
});
