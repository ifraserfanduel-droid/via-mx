import type { PreferredAi } from "@via-mx/shared/ai/launch";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { SetupStep } from "@/lib/ai/page-assistant";
import { MCP_URL } from "@/lib/env-web";
import { useTheme } from "@/providers/ThemeProvider";

/** What the bar shows: a step seen on the provider's page, or one Via-MX knows about itself. */
type BarStep = SetupStep | "finishing" | "ready" | "website";

const STAGES = ["Sign in", "Add", "Connect", "Ready"] as const;

function stageOf(step: BarStep): number {
  if (step === "login" || step === "email") return 0;
  if (step === "finish" || step === "finishing") return 2;
  if (step === "ready") return 3;
  return 1;
}

const ADD_HINT: Record<PreferredAi, string> = {
  claude: "tap Add, then Add custom connector",
  chatgpt: "tap Add, then Add custom MCP server",
  grok: "scroll down and tap Add a custom connector",
  gemini: "",
};

function message(step: BarStep, name: string, provider: PreferredAi, guiding: boolean): string {
  if (step === "website") {
    return "Gemini only adds Via-MX on its website, for US accounts aged 18 or over. You can still ask it questions here.";
  }
  if (step === "ready") return `${name} is connected to your maps. If a switch is highlighted, turn it on first.`;
  if (step === "finishing") return `Finishing the connection with ${name}…`;
  if (step === "blocked") return `${name} is showing a pop-up. Close or answer it, then we carry on.`;
  if (step === "login") return `Sign in to ${name} with your email. Joined with Google? Use that Gmail address. Google, Apple and passkey buttons do not work inside apps.`;
  if (step === "email") return `Open the email from ${name} on this phone and tap the link. It gives you a code: type it here.`;
  if (!guiding) return `Connect ${name} so it can use your maps.`;
  if (step === "go") return `Opening the ${name} page where you add Via-MX.`;
  if (step === "add") return `Follow the pink arrow. If you do not see it, ${ADD_HINT[provider]}.`;
  if (step === "check") return "We filled in the Via-MX link. If it looks right, tap the tick on the pink label.";
  if (step === "form") return "Follow the pink arrow to finish adding Via-MX.";
  return "Via-MX is added. Follow the arrow to connect it, then tap Allow when Via-MX asks.";
}

/** Slim strip above the provider page that walks the user through connecting Via-MX. */
export function AiSetupGuideBar({
  provider,
  name,
  step,
  guiding,
  compact,
  onStart,
  onOpenSetup,
  onSkip,
  onAskFirst,
  onConfirmLink,
  onHeight,
}: {
  provider: PreferredAi;
  name: string;
  step: BarStep;
  guiding: boolean;
  /** Shows only the four steps, to leave room for the page while typing. */
  compact: boolean;
  onStart: () => void;
  onOpenSetup: () => void;
  onSkip: () => void;
  onAskFirst: () => void;
  onConfirmLink: () => void;
  onHeight: (height: number) => void;
}) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const [lastStage, setLastStage] = useState(0);
  // A pop-up on the page says nothing about progress, so the last known stage stays.
  const stage = step === "blocked" ? lastStage : stageOf(step);
  if (stage !== lastStage) setLastStage(stage);
  const signingIn = step === "login" || step === "email" || step === "blocked";

  const primary =
    step === "ready"
      ? { label: "Ask my first question", onPress: onAskFirst }
      : step === "website" || step === "finishing" || signingIn
        ? null
        : !guiding
          ? { label: "Set it up", onPress: onStart }
          : step === "go"
            ? { label: "Take me there", onPress: onOpenSetup }
            : step === "check"
              ? { label: "Link is right", onPress: onConfirmLink }
              : null;
  const canCopy = guiding && (step === "add" || step === "form");

  return (
    <View
      onLayout={(event) => onHeight(Math.ceil(event.nativeEvent.layout.height))}
      style={[styles.bar, { backgroundColor: theme.surface, borderBottomColor: theme.hairline }]}
    >
      {step === "website" ? null : (
        <View style={styles.stages} accessible accessibilityLabel={`Step ${stage + 1} of 4: ${STAGES[stage]}`}>
          {STAGES.map((label, index) => (
            <Text
              key={label}
              numberOfLines={1}
              style={[
                styles.stage,
                {
                  color: index === stage ? theme.text : theme.muted,
                  borderTopColor: index <= stage ? theme.accent : theme.hairline,
                },
              ]}
            >
              {index < stage || step === "ready" ? `✓ ${label}` : `${index + 1} ${label}`}
            </Text>
          ))}
        </View>
      )}
      {compact ? null : (
        <>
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
            {canCopy ? (
              <Pressable
                onPress={() => void Clipboard.setStringAsync(MCP_URL).then(() => setCopied(true))}
                accessibilityRole="button"
                style={[styles.button, { borderColor: theme.hairline }]}
              >
                <Text style={[styles.buttonLabel, { color: theme.text }]}>{copied ? "Copied" : "Copy link"}</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onSkip} accessibilityRole="button" style={[styles.button, { borderColor: theme.hairline }]}>
              <Text style={[styles.buttonLabel, { color: theme.text }]}>{step === "ready" || step === "website" ? "Close" : "Not now"}</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingHorizontal: 12, paddingVertical: 8, gap: 8, borderBottomWidth: 2 },
  stages: { flexDirection: "row", gap: 6 },
  stage: { flex: 1, borderTopWidth: 3, paddingTop: 3, fontSize: 11, fontFamily: "PixelifySans_600SemiBold" },
  message: { fontSize: 14, lineHeight: 19, fontFamily: "PixelifySans_600SemiBold" },
  actions: { flexDirection: "row", gap: 8 },
  button: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderWidth: 2, borderRadius: 2 },
  buttonLabel: { fontSize: 14, fontFamily: "PixelifySans_700Bold" },
});
