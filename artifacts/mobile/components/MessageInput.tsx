import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";

interface MessageInputProps {
  onSendText: (text: string) => void;
  onSendUrl: () => void;
  onSendLocation: () => void;
  onSendImage: () => void;
  onSendReminder: () => void;
  remainingImages: number;
}

export function MessageInput({
  onSendText,
  onSendUrl,
  onSendLocation,
  onSendImage,
  onSendReminder,
  remainingImages,
}: MessageInputProps) {
  const colors = useColors();
  const [text, setText] = useState("");
  const [showActions, setShowActions] = useState(false);

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onSendText(trimmed);
    setText("");
  };

  const actions = [
    { icon: "link" as const, onPress: onSendUrl, label: "URL" },
    { icon: "map-pin" as const, onPress: onSendLocation, label: "Location" },
    { icon: "image" as const, onPress: onSendImage, label: "Image", disabled: remainingImages <= 0 },
    { icon: "bell" as const, onPress: onSendReminder, label: "Reminder" },
  ];

  return (
    <View style={styles.wrapper}>
      {showActions && (
        <View style={[styles.actionsRow, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
          {actions.map((action) => (
            <Pressable
              key={action.icon}
              onPress={() => {
                if (!action.disabled) {
                  action.onPress();
                  setShowActions(false);
                }
              }}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: colors.secondary,
                  borderRadius: colors.radius,
                  opacity: action.disabled ? 0.3 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <Feather name={action.icon} size={18} color={colors.primary} />
            </Pressable>
          ))}
        </View>
      )}
      <View style={[styles.inputRow, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
        <Pressable
          onPress={() => setShowActions(!showActions)}
          style={({ pressed }) => [styles.plusBtn, { opacity: pressed ? 0.7 : 1 }]}
        >
          <Feather name={showActions ? "x" : "plus"} size={20} color={colors.primary} />
        </Pressable>
        <TextInput
          style={[styles.input, { color: colors.foreground }]}
          placeholder="Message..."
          placeholderTextColor={colors.mutedForeground}
          value={text}
          onChangeText={setText}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          multiline
          maxLength={2000}
        />
        <Pressable
          onPress={handleSend}
          style={({ pressed }) => [
            styles.sendBtn,
            {
              backgroundColor: text.trim() ? colors.primary : colors.secondary,
              borderRadius: colors.radius,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
          disabled={!text.trim()}
        >
          <Feather name="send" size={16} color={text.trim() ? colors.primaryForeground : colors.mutedForeground} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 8,
    padding: 8,
    borderWidth: 1,
  },
  actionBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    padding: 8,
    borderWidth: 1,
  },
  plusBtn: {
    padding: 4,
    alignSelf: "flex-end",
    marginBottom: 2,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    maxHeight: 100,
    paddingVertical: 4,
  },
  sendBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
});
