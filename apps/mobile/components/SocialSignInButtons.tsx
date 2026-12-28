import { schemeOfPalette } from "@via-mx/shared/theme/mode";
import * as AppleAuthentication from "expo-apple-authentication";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { AppleLogo } from "@/components/AppleLogo";
import { GoogleLogo } from "@/components/GoogleLogo";
import { signInWithApple, usesNativeAppleSignIn } from "@/lib/auth/apple-sign-in";
import { signInWithGoogleNative } from "@/lib/auth/google-sign-in";
import { useTheme, useUiTheme } from "@/providers/ThemeProvider";

export function SocialSignInButtons({ onError }: { onError: (message: string | null) => void }) {
  const theme = useTheme();
  const { palette } = useUiTheme();
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);

  async function run(provider: "google" | "apple") {
    setBusy(provider);
    onError(null);
    const result = provider === "google" ? await signInWithGoogleNative() : await signInWithApple();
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
          styles.social,
          { borderColor: theme.hairline, backgroundColor: theme.bg },
          pressed && !disabled ? styles.pressed : null,
        ]}
      >
        {busy === "google" ? (
          <ActivityIndicator color={theme.text} size="small" />
        ) : (
          <>
            <GoogleLogo size={18} />
            <Text style={[styles.socialLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>
              Continue with Google
            </Text>
          </>
        )}
      </Pressable>
      {usesNativeAppleSignIn() ? (
        <View pointerEvents={disabled ? "none" : "auto"} style={busy === "apple" ? styles.pressed : null}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={appleStyle}
            cornerRadius={8}
            style={styles.apple}
            onPress={() => void run("apple")}
          />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Apple"
          disabled={disabled}
          onPress={() => void run("apple")}
          style={({ pressed }) => [
            styles.social,
            { borderColor: theme.hairline, backgroundColor: theme.bg },
            pressed && !disabled ? styles.pressed : null,
          ]}
        >
          {busy === "apple" ? (
            <ActivityIndicator color={theme.text} size="small" />
          ) : (
            <>
              <AppleLogo size={18} color={theme.text} />
              <Text style={[styles.socialLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>
                Continue with Apple
              </Text>
            </>
          )}
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: 12,
    width: "100%",
  },
  social: {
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
  socialLabel: {
    fontSize: 16,
    fontWeight: "600",
  },
  apple: {
    width: "100%",
    height: 44,
  },
  pressed: {
    opacity: 0.85,
  },
});
