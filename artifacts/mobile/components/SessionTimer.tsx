import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useColors } from "@/hooks/useColors";
import { getRemainingTime } from "@/utils/crypto";

interface SessionTimerProps {
  createdAt: number;
  expiryMs: number;
}

export function SessionTimer({ createdAt, expiryMs }: SessionTimerProps) {
  const colors = useColors();
  const [remaining, setRemaining] = useState(getRemainingTime(createdAt, expiryMs));

  useEffect(() => {
    const interval = setInterval(() => {
      setRemaining(getRemainingTime(createdAt, expiryMs));
    }, 1000);
    return () => clearInterval(interval);
  }, [createdAt, expiryMs]);

  const totalMs = expiryMs;
  const elapsedMs = Date.now() - createdAt;
  const progress = Math.max(0, Math.min(1, 1 - elapsedMs / totalMs));
  const isLow = progress < 0.2;

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: colors.radius }]}>
      <Feather name="clock" size={14} color={isLow ? colors.destructive : colors.primary} />
      <Text style={[styles.text, { color: isLow ? colors.destructive : colors.primary }]}>
        {remaining}
      </Text>
      <View style={[styles.progressBg, { backgroundColor: colors.muted, borderRadius: 2 }]}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${progress * 100}%`,
              backgroundColor: isLow ? colors.destructive : colors.primary,
              borderRadius: 2,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  text: {
    fontSize: 13,
    fontFamily: "Inter_600SemiBold",
  },
  progressBg: {
    flex: 1,
    height: 4,
  },
  progressFill: {
    height: 4,
  },
});
