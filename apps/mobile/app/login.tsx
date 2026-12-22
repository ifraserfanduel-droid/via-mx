import { Redirect } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { EmailSignIn } from "@/components/EmailSignIn";
import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { SocialSignInButtons } from "@/components/SocialSignInButtons";
import { webAppOrigin } from "@/lib/env-web";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

export default function LoginScreen() {
  const theme = useTheme();
  const { loading, configured, session } = useAuth();
  const [error, setError] = useState<string | null>(null);

  // After Google/Apple sign-in, AuthProvider updates session but this screen used to stay mounted.
  if (!loading && session) {
    return <Redirect href="/home" />;
  }

  if (loading) {
    return (
      <View style={[styles.safe, styles.loading, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brandHeader}>
          <ViaMxLogo variant="horizontal" height={40} />
          <Text style={[styles.kicker, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>
            Trips and city guides
          </Text>
        </View>
        <Text style={[styles.body, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>
          Sign in to keep your maps in step across your phone and the web.
        </Text>
        {configured ? (
          <>
            <SocialSignInButtons onError={setError} />
            <EmailSignIn onError={setError} />
          </>
        ) : (
          <Text style={[styles.body, { color: theme.rose, fontFamily: "PixelifySans_400Regular" }]}>
            Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to apps/mobile/.env (see .env.example).
          </Text>
        )}
        {error ? (
          <Text style={[styles.error, { color: theme.rose, fontFamily: "PixelifySans_400Regular" }]} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
        <View style={styles.legal}>
          {(["terms", "privacy"] as const).map((page) => (
            <Pressable key={page} accessibilityRole="link" onPress={() => void Linking.openURL(`${webAppOrigin()}/${page}`)}>
              <Text style={[styles.legalLink, { color: theme.muted }]}>{page === "terms" ? "Terms" : "Privacy"}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  loading: {
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    paddingBottom: 24,
    gap: 20,
  },
  legal: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 24,
  },
  legalLink: {
    fontSize: 14,
    textDecorationLine: "underline",
    fontFamily: "PixelifySans_400Regular",
  },
  brandHeader: {
    alignItems: "center",
    gap: 12,
  },
  kicker: {
    fontSize: 13,
    textTransform: "uppercase",
    letterSpacing: 1.2,
    textAlign: "center",
  },
  body: {
    fontSize: 16,
    lineHeight: 24,
  },
  error: {
    fontSize: 15,
    lineHeight: 22,
  },
});
