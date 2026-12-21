import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { useHardwareBack } from "@/hooks/useHardwareBack";
import { acceptInvite } from "@/lib/collab/invites";
import { acceptInviteToken } from "@/lib/web-api";
import { labelForUser } from "@/lib/collab/collab-data";
import { webAppOrigin } from "@/lib/env-web";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

export default function JoinTripScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token: string }>();
  const { loading, session, user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inviteToken = Array.isArray(token) ? token[0] : token;
  const webJoinUrl = inviteToken ? `${webAppOrigin()}/join/${encodeURIComponent(inviteToken)}` : webAppOrigin();

  const onHardwareBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    router.replace("/home");
    return true;
  }, [router]);

  useHardwareBack(onHardwareBack);

  async function joinNative() {
    if (!inviteToken || !user) return;
    setBusy(true);
    setError(null);
    try {
      await acceptInviteToken(inviteToken);
      router.replace("/home");
    } catch {
      try {
        await acceptInvite(inviteToken, user.id, labelForUser(user));
        router.replace("/home");
      } catch (fallback) {
        setError(fallback instanceof Error ? fallback.message : "Could not join this trip in the app.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function openWebJoin() {
    await Linking.openURL(webJoinUrl);
  }

  if (!loading && !session) {
    return <Redirect href="/login" />;
  }

  if (loading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ViaMxLogo variant="stacked" height={64} />
      <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Join this trip</Text>
      <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 15, lineHeight: 22 }}>
        Accept the invite in Via-MX, or open the web join page if this device cannot read the invite yet.
      </Text>
      <Pressable
        onPress={() => void joinNative()}
        disabled={busy || !inviteToken}
        style={[styles.primary, { backgroundColor: theme.accent, opacity: busy ? 0.5 : 1 }]}
        accessibilityRole="button"
      >
        <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>{busy ? "Joining…" : "Join trip"}</Text>
      </Pressable>
      <Pressable onPress={() => void openWebJoin()} accessibilityRole="link">
        <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.accent }}>
          Open web join page
        </Text>
      </Pressable>
      {error ? <Text style={{ color: theme.accent, fontFamily: "PixelifySans_400Regular" }}>{error}</Text> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: 24, gap: 16, justifyContent: "center" },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 32 },
  primary: { alignSelf: "flex-start", borderRadius: 2, paddingHorizontal: 20, paddingVertical: 12 },
});
