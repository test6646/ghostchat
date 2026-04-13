import { useApp } from "@/context/AppContext";
import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";

export default function Index() {
  const { isLoadingProfile, hasOnboarded } = useApp();
  if (isLoadingProfile) {
    return (
      <View style={{ flex: 1, backgroundColor: "#0F0E0E", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color="#AD9A72" />
      </View>
    );
  }
  return hasOnboarded ? <Redirect href="/(tabs)/chats" /> : <Redirect href="/onboarding" />;
}
