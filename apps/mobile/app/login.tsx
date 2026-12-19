import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { SocialSignInButtons } from "@/components/SocialSignInButtons";
import { isSupabaseConfigured } from "@/lib/env";
import { useTheme } from "@/providers/ThemeProvider";

export default function LoginScreen() {
  const theme = useTheme();
  const [error, setError] = useState<string | null>(null);
  const configured = isSupabaseConfigured();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
      <View style={styles.content}>
        <View style={styles.brandHeader}>
          <ViaMxLogo variant="horizontal" height={40} />
          <Text style={[styles.kicker, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>
            Trips and city guides
          </Text>
        </View>
        <Text style={[styles.body, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
          Native sign-in with Google or Apple. Your maps stay in the same Supabase account as the web app.
        </Text>
        {configured ? (
          <SocialSignInButtons onError={setError} />
        ) : (
          <Text style={[styles.body, { color: theme.rose, fontFamily: "SourceSans3_400Regular" }]}>
            Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to apps/mobile/.env (see .env.example).
          </Text>
        )}
        {error ? (
          <Text style={[styles.error, { color: theme.rose, fontFamily: "SourceSans3_400Regular" }]} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 48,
    gap: 20,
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
