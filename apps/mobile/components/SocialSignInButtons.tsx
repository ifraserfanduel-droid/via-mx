import { schemeOfPalette } from "@via-mx/shared/theme/mode";
import * as AppleAuthentication from "expo-apple-authentication";
import { useState } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { GoogleLogo } from "@/components/GoogleLogo";
import { signInWithAppleNative, isAppleSignInAvailable } from "@/lib/auth/apple-sign-in";
import { signInWithGoogleNative } from "@/lib/auth/google-sign-in";
import { useTheme, useUiTheme } from "@/providers/ThemeProvider";

export function SocialSignInButtons({ onError }: { onError: (message: string | null) => void }) {
  const theme = useTheme();
  const { palette } = useUiTheme();
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);

  async function run(provider: "google" | "apple") {
    setBusy(provider);
    onError(null);
    const result = provider === "google" ? await signInWithGoogleNative() : await signInWithAppleNative();
    setBusy(null);
    if (!result.ok) onError(result.error);
  }

  const disabled = busy !== null;
  const appleStyle =
    schemeOfPalette(palette) === "dark"
      ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
      : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK;

  return (
    <View style={styles.stack}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Continue with Google"
        disabled={disabled}
        onPress={() => void run("google")}
        style={({ pressed }) => [
          styles.google,
          { borderColor: theme.hairline, backgroundColor: theme.bg },
          pressed && !disabled ? styles.pressed : null,
        ]}
      >
        {busy === "google" ? (
          <ActivityIndicator color={theme.text} size="small" />
        ) : (
          <>
            <GoogleLogo size={18} />
            <Text style={[styles.googleLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>
              Continue with Google
            </Text>
          </>
        )}
      </Pressable>
      {isAppleSignInAvailable() ? (
        <View pointerEvents={disabled ? "none" : "auto"} style={busy === "apple" ? styles.pressed : null}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={appleStyle}
            cornerRadius={8}
            style={styles.apple}
            onPress={() => void run("apple")}
          />
        </View>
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
  google: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderWidth: 2,
    borderRadius: 2,
  },
  googleLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  apple: {
    width: "100%",
    height: 44,
  },
  hint: {
    fontSize: 14,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.85,
  },
});
