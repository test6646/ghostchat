import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { ActionButton } from "@/components/ActionButton";
import { useColors } from "@/hooks/useColors";

interface ReminderModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (text: string, delayMinutes: number) => void;
}

const DELAY_OPTIONS = [
  { label: "5 min", value: 5 },
  { label: "15 min", value: 15 },
  { label: "30 min", value: 30 },
  { label: "1 hour", value: 60 },
  { label: "2 hours", value: 120 },
];

export function ReminderModal({ visible, onClose, onSubmit }: ReminderModalProps) {
  const colors = useColors();
  const [text, setText] = useState("");
  const [delay, setDelay] = useState(15);

  const handleSubmit = () => {
    if (!text.trim()) return;
    onSubmit(text.trim(), delay);
    setText("");
    setDelay(15);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.content, { backgroundColor: colors.card, borderRadius: colors.radius }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Feather name="bell" size={18} color={colors.warning} />
              <Text style={[styles.title, { color: colors.foreground }]}>Set Reminder</Text>
            </View>
            <Pressable onPress={onClose}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>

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
            placeholder="Reminder message..."
            placeholderTextColor={colors.mutedForeground}
            value={text}
            onChangeText={setText}
            autoFocus
          />

          <Text style={[styles.label, { color: colors.mutedForeground }]}>REMIND IN</Text>
          <View style={styles.delayOptions}>
            {DELAY_OPTIONS.map((opt) => (
              <Pressable
                key={opt.value}
                onPress={() => setDelay(opt.value)}
                style={[
                  styles.delayBtn,
                  {
                    backgroundColor: delay === opt.value ? colors.primary : colors.secondary,
                    borderColor: delay === opt.value ? colors.primary : colors.border,
                    borderRadius: colors.radius,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.delayText,
                    { color: delay === opt.value ? colors.primaryForeground : colors.secondaryForeground },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <ActionButton title="Set Reminder" onPress={handleSubmit} disabled={!text.trim()} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  content: {
    padding: 24,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  input: {
    padding: 14,
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    borderWidth: 1,
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  delayOptions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  delayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  delayText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
  },
});
