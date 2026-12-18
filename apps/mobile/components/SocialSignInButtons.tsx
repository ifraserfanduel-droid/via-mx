import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { signInWithAppleNative, isAppleSignInAvailable } from "@/lib/auth/apple-sign-in";
import { signInWithGoogleNative } from "@/lib/auth/google-sign-in";
import { useTheme } from "@/providers/ThemeProvider";

export function SocialSignInButtons({ onError }: { onError: (message: string | null) => void }) {
  const theme = useTheme();
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);

  async function run(provider: "google" | "apple") {
    setBusy(provider);
    onError(null);
    const result = provider === "google" ? await signInWithGoogleNative() : await signInWithAppleNative();
    setBusy(null);
    if (!result.ok) onError(result.error);
  }

  const disabled = busy !== null;

  return (
    <View style={styles.stack}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={() => void run("google")}
        style={({ pressed }) => [
          styles.row,
          { borderColor: theme.hairline, backgroundColor: theme.bg },
          pressed && !disabled ? styles.pressed : null,
        ]}
      >
        {busy === "google" ? <ActivityIndicator color={theme.rose} /> : <Text style={[styles.provider, { color: theme.text }]}>Continue with Google</Text>}
      </Pressable>
      {isAppleSignInAvailable() ? (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => void run("apple")}
          style={({ pressed }) => [
            styles.row,
            styles.apple,
            pressed && !disabled ? styles.pressed : null,
          ]}
        >
          {busy === "apple" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={[styles.provider, styles.appleText]}>Continue with Apple</Text>
          )}
        </Pressable>
      ) : Platform.OS === "android" ? (
        <Text style={[styles.hint, { color: theme.muted }]}>Sign in with Apple is available on the iOS build.</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 12,
    width: "100%",
  },
  row: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  apple: {
    backgroundColor: "#000",
    borderColor: "#000",
  },
  provider: {
    fontSize: 16,
    fontWeight: "600",
  },
  appleText: {
    color: "#fff",
  },
  hint: {
    fontSize: 14,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.85,
  },
});