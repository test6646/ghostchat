import * as Haptics from "expo-haptics";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import { EXPIRY_OPTIONS } from "@/utils/crypto";

interface ExpirySelectorProps {
  selected: number;
  onSelect: (value: number) => void;
}

export function ExpirySelector({ selected, onSelect }: ExpirySelectorProps) {
  const colors = useColors();

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>SESSION DURATION</Text>
      <View style={styles.options}>
        {EXPIRY_OPTIONS.map((option) => {
          const isSelected = selected === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => {
                if (Platform.OS !== "web") {
                  Haptics.selectionAsync();
                }
                onSelect(option.value);
              }}
              style={[
                styles.option,
                {
                  backgroundColor: isSelected ? colors.primary : colors.secondary,
                  borderColor: isSelected ? colors.primary : colors.border,
                  borderRadius: colors.radius,
                },
              ]}
            >
              <Text
                style={[
                  styles.optionText,
                  { color: isSelected ? colors.primaryForeground : colors.secondaryForeground },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  label: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 2,
  },
  options: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
  },
  optionText: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
});
