import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { WalkieTalkieButton } from "@/components/WalkieTalkieButton";
import { useChat } from "@/context/ChatContext";
import { useColors } from "@/hooks/useColors";

export default function WalkieTalkieScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { session, walkieTalkie, setWalkieTalkieStatus, setIsTalking, switchTurn } = useChat();

  const [duration, setDuration] = useState(0);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;

  useEffect(() => {
    if (walkieTalkie.status !== "active") return;
    const interval = setInterval(() => {
      setDuration((d) => d + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [walkieTalkie.status]);

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  if (!session) {
    router.replace("/");
    return null;
  }

  if (walkieTalkie.status === "idle") {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.foreground }]}>Walkie-Talkie</Text>
          <View style={{ width: 22 }} />
        </View>

        <View style={styles.idleContent}>
          <View style={[styles.radioIcon, { borderColor: colors.primary }]}>
            <Feather name="radio" size={48} color={colors.primary} />
          </View>
          <Text style={[styles.idleTitle, { color: colors.foreground }]}>Push-to-Talk Audio</Text>
          <Text style={[styles.idleDesc, { color: colors.mutedForeground }]}>
            Start a walkie-talkie session for real-time voice communication. One person speaks at a time.
          </Text>

          <Pressable
            onPress={() => setWalkieTalkieStatus("active")}
            style={{ width: "100%", paddingHorizontal: 24 }}
          >
            <LinearGradient
              colors={[colors.primary, "#8A7B5A"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.startBtn, { borderRadius: colors.radius }]}
            >
              <Feather name="mic" size={20} color={colors.primaryForeground} />
              <Text style={[styles.startBtnText, { color: colors.primaryForeground }]}>
                Start Session
              </Text>
            </LinearGradient>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Walkie-Talkie</Text>
        <View style={[styles.liveBadge, { backgroundColor: colors.success + "20", borderRadius: colors.radius }]}>
          <View style={[styles.liveDot, { backgroundColor: colors.success }]} />
          <Text style={[styles.liveText, { color: colors.success }]}>LIVE</Text>
        </View>
      </View>

      <View style={styles.activeContent}>
        <Text style={[styles.durationText, { color: colors.primary }]}>
          {formatDuration(duration)}
        </Text>

        <View style={[styles.signalIndicator, { borderColor: colors.border, borderRadius: colors.radius }]}>
          <Feather name="wifi" size={16} color={colors.success} />
          <Text style={[styles.signalText, { color: colors.mutedForeground }]}>Connected</Text>
        </View>

        <WalkieTalkieButton
          isTalking={walkieTalkie.isTalking}
          myTurn={walkieTalkie.myTurn}
          onTalkStart={() => setIsTalking(true)}
          onTalkEnd={() => setIsTalking(false)}
          onSwitchTurn={switchTurn}
          onHold={() => setWalkieTalkieStatus("hold")}
          onEnd={() => {
            setWalkieTalkieStatus("idle");
            setDuration(0);
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  liveText: {
    fontSize: 10,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
  },
  idleContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 40,
  },
  radioIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  idleTitle: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  idleDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 16,
  },
  startBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 16,
  },
  startBtnText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  activeContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 32,
  },
  durationText: {
    fontSize: 36,
    fontFamily: "Inter_700Bold",
    letterSpacing: 2,
  },
  signalIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
  },
  signalText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
});
