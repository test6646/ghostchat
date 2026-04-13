import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useColors } from "@/hooks/useColors";

interface WalkieTalkieButtonProps {
  isTalking: boolean;
  myTurn: boolean;
  onTalkStart: () => void;
  onTalkEnd: () => void;
  onSwitchTurn: () => void;
  onHold: () => void;
  onEnd: () => void;
}

export function WalkieTalkieButton({
  isTalking,
  myTurn,
  onTalkStart,
  onTalkEnd,
  onSwitchTurn,
  onHold,
  onEnd,
}: WalkieTalkieButtonProps) {
  const colors = useColors();
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isTalking) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ]),
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [isTalking, pulseAnim]);

  const handlePressIn = () => {
    if (!myTurn) return;
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }
    onTalkStart();
  };

  const handlePressOut = () => {
    if (!myTurn) return;
    onTalkEnd();
  };

  return (
    <View style={styles.container}>
      <View style={styles.talkSection}>
        <Text style={[styles.statusText, { color: colors.mutedForeground }]}>
          {isTalking ? "TRANSMITTING" : myTurn ? "HOLD TO TALK" : "LISTENING..."}
        </Text>
        <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
          <Pressable
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            style={[
              styles.talkBtn,
              {
                backgroundColor: isTalking ? colors.destructive : myTurn ? colors.primary : colors.muted,
                borderColor: isTalking ? colors.destructive : colors.primary,
              },
            ]}
          >
            <Feather
              name="mic"
              size={40}
              color={isTalking ? "#FFFFFF" : myTurn ? colors.primaryForeground : colors.mutedForeground}
            />
          </Pressable>
        </Animated.View>
      </View>

      <View style={styles.controls}>
        <Pressable
          onPress={onSwitchTurn}
          style={({ pressed }) => [
            styles.controlBtn,
            { backgroundColor: colors.secondary, borderRadius: colors.radius, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Feather name="repeat" size={20} color={colors.primary} />
          <Text style={[styles.controlLabel, { color: colors.primary }]}>Over</Text>
        </Pressable>

        <Pressable
          onPress={onHold}
          style={({ pressed }) => [
            styles.controlBtn,
            { backgroundColor: colors.secondary, borderRadius: colors.radius, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Feather name="pause" size={20} color={colors.warning} />
          <Text style={[styles.controlLabel, { color: colors.warning }]}>Hold</Text>
        </Pressable>

        <Pressable
          onPress={onEnd}
          style={({ pressed }) => [
            styles.controlBtn,
            { backgroundColor: colors.secondary, borderRadius: colors.radius, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Feather name="x-circle" size={20} color={colors.destructive} />
          <Text style={[styles.controlLabel, { color: colors.destructive }]}>End</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 32,
  },
  talkSection: {
    alignItems: "center",
    gap: 16,
  },
  statusText: {
    fontSize: 12,
    fontFamily: "Inter_600SemiBold",
    letterSpacing: 3,
  },
  talkBtn: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
  },
  controls: {
    flexDirection: "row",
    gap: 16,
  },
  controlBtn: {
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 14,
    minWidth: 80,
  },
  controlLabel: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
});
