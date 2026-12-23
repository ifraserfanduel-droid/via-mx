import type { PreferredAi } from "@via-mx/shared/ai/launch";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { SetupStep } from "@/lib/ai/page-assistant";
import { MCP_URL } from "@/lib/env-web";
import { useTheme } from "@/providers/ThemeProvider";

const ADD_HINT: Record<PreferredAi, string> = {
  claude: "Tap Add, then Add custom connector.",
  chatgpt: "Tap the plus button, then Add custom MCP server.",
  grok: "Tap New Connector, then Custom.",
  gemini: "Open Settings, then Connected Apps, and add a custom app. If it is missing, use a computer.",
};

function message(step: SetupStep, name: string, provider: PreferredAi, guiding: boolean): string {
  if (step === "blocked") return `${name} is showing a pop-up. Close or answer it, then we carry on.`;
  if (step === "login" && provider === "gemini") return "Log in to Gemini with your Google account.";
  if (step === "login") return `Log in to ${name} with your email. Google, Apple and passkey sign-in do not work inside apps.`;
  if (step === "email") return `Open the email from ${name} on this phone and tap the link. It gives you a code: type it here.`;
  if (!guiding) return `Is Via-MX connected to ${name} yet?`;
  if (step === "go") return `Next, open the ${name} page where you add Via-MX.`;
  if (step === "add") return `Tapping through for you. If it stops: ${ADD_HINT[provider]}`;
  if (step === "check") return "We filled in the Via-MX link. If it looks right, tap the tick on the pink label.";
  if (step === "form") return "Follow the arrow. No arrow? Scroll down, tick the trust box, then tap Create or Add.";
  return "Via-MX is on the list. Connect it and sign in, then tap Done.";
}

/** Slim strip above the provider page that walks the user through connecting Via-MX. */
export function AiSetupGuideBar({
  provider,
  name,
  step,
  guiding,
  onStart,
  onOpenSetup,
  onDone,
  onConfirmLink,
  onHeight,
}: {
  provider: PreferredAi;
  name: string;
  step: SetupStep;
  guiding: boolean;
  onStart: () => void;
  onOpenSetup: () => void;
  onDone: () => void;
  onConfirmLink: () => void;
  onHeight: (height: number) => void;
}) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const loggedIn = step !== "login" && step !== "email" && step !== "blocked";

  const primary = !loggedIn
    ? null
    : !guiding
      ? { label: "Set it up for me", onPress: onStart }
      : step === "go"
        ? { label: "Take me there", onPress: onOpenSetup }
        : step === "check"
          ? { label: "Link is right", onPress: onConfirmLink }
          : {
            label: copied ? "Copied" : "Copy link",
            onPress: () => {
              void Clipboard.setStringAsync(MCP_URL).then(() => setCopied(true));
            },
          };

  return (
    <View
      onLayout={(event) => onHeight(Math.ceil(event.nativeEvent.layout.height))}
      style={[styles.bar, { backgroundColor: theme.surface, borderBottomColor: theme.hairline }]}
    >
      <Text accessibilityLiveRegion="polite" style={[styles.message, { color: theme.text }]}>
        {message(step, name, provider, guiding)}
      </Text>
      <View style={styles.actions}>
        {primary ? (
          <Pressable
            onPress={primary.onPress}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.accent, borderColor: theme.accent }]}
          >
            <Text style={[styles.buttonLabel, { color: theme.accentInk }]}>{primary.label}</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={onDone}
          accessibilityRole="button"
          style={[styles.button, { borderColor: theme.hairline }]}
        >
          <Text style={[styles.buttonLabel, { color: theme.text }]}>{guiding ? "Done" : "Already done"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 2 },
  message: { fontSize: 14, lineHeight: 19, fontFamily: "PixelifySans_600SemiBold" },
  actions: { flexDirection: "row", gap: 8 },
  button: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderWidth: 2, borderRadius: 2 },
  buttonLabel: { fontSize: 14, fontFamily: "PixelifySans_700Bold" },
});
