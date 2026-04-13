import { Feather } from "@expo/vector-icons";
import React from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import type { ChatMessage } from "@/types/chat";
import { decryptMessage } from "@/utils/crypto";

interface ChatBubbleProps {
  message: ChatMessage;
  isOwn: boolean;
  sessionKey: string;
}

export function ChatBubble({ message, isOwn, sessionKey }: ChatBubbleProps) {
  const colors = useColors();
  const decrypted = decryptMessage(message.content, sessionKey);

  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const renderContent = () => {
    switch (message.type) {
      case "url":
        return (
          <Pressable onPress={() => Linking.openURL(decrypted)}>
            <View style={styles.urlContainer}>
              <Feather name="link" size={14} color={colors.primary} />
              <Text style={[styles.urlText, { color: colors.primary }]} numberOfLines={2}>
                {decrypted}
              </Text>
            </View>
          </Pressable>
        );
      case "location":
        return (
          <View style={styles.locationContainer}>
            <Feather name="map-pin" size={16} color={isOwn ? colors.primaryForeground : colors.primary} />
            <Text style={[styles.locationText, { color: isOwn ? colors.primaryForeground : colors.foreground }]}>
              Location Shared
            </Text>
            {message.metadata?.latitude && message.metadata?.longitude && (
              <Text style={[styles.coordText, { color: isOwn ? colors.primaryForeground : colors.mutedForeground }]}>
                {message.metadata.latitude.toFixed(4)}, {message.metadata.longitude.toFixed(4)}
              </Text>
            )}
          </View>
        );
      case "reminder":
        return (
          <View style={styles.reminderContainer}>
            <Feather name="bell" size={14} color={isOwn ? colors.primaryForeground : colors.warning} />
            <Text style={[styles.messageText, { color: isOwn ? colors.primaryForeground : colors.foreground }]}>
              {decrypted}
            </Text>
            {message.metadata?.reminderTime && (
              <Text style={[styles.reminderTime, { color: isOwn ? colors.primaryForeground : colors.mutedForeground }]}>
                {new Date(message.metadata.reminderTime).toLocaleString()}
              </Text>
            )}
          </View>
        );
      case "image":
        return (
          <View style={styles.imageContainer}>
            <Feather name="image" size={24} color={isOwn ? colors.primaryForeground : colors.primary} />
            <Text style={[styles.messageText, { color: isOwn ? colors.primaryForeground : colors.foreground }]}>
              [Encrypted Image]
            </Text>
          </View>
        );
      default:
        return (
          <Text style={[styles.messageText, { color: isOwn ? colors.primaryForeground : colors.foreground }]}>
            {decrypted}
          </Text>
        );
    }
  };

  return (
    <View style={[styles.wrapper, isOwn ? styles.wrapperOwn : styles.wrapperOther]}>
      <View
        style={[
          styles.bubble,
          {
            backgroundColor: isOwn ? colors.primary : colors.card,
            borderRadius: colors.radius,
            borderColor: isOwn ? colors.primary : colors.border,
          },
        ]}
      >
        {renderContent()}
        <View style={styles.footer}>
          <Feather name="lock" size={10} color={isOwn ? colors.primaryForeground : colors.mutedForeground} style={{ opacity: 0.5 }} />
          <Text style={[styles.time, { color: isOwn ? colors.primaryForeground : colors.mutedForeground }]}>
            {time}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: 16,
    marginVertical: 2,
  },
  wrapperOwn: {
    alignItems: "flex-end",
  },
  wrapperOther: {
    alignItems: "flex-start",
  },
  bubble: {
    maxWidth: "80%",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  messageText: {
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    lineHeight: 20,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  time: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
    opacity: 0.7,
  },
  urlContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  urlText: {
    fontSize: 14,
    fontFamily: "Inter_500Medium",
    textDecorationLine: "underline",
    flex: 1,
  },
  locationContainer: {
    gap: 4,
  },
  locationText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
  coordText: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  reminderContainer: {
    gap: 4,
  },
  reminderTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  imageContainer: {
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
});
