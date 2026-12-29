import { PREFERRED_AIS, type PreferredAi } from "@via-mx/shared/ai/launch";
import { useRef } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { AppModal } from "@/components/ui/AppModal";
import { useTheme } from "@/providers/ThemeProvider";

const CHOICES: Record<PreferredAi, { name: string; plan: string }> = {
  claude: { name: "Claude", plan: "Works with a free account" },
  chatgpt: { name: "ChatGPT", plan: "May need a paid plan" },
  grok: { name: "Grok", plan: "May need a paid plan" },
  gemini: { name: "Gemini", plan: "" },
};

const STEPS = ["Sign in to your AI", "Add Via-MX, with the link filled in for you", "Tap Allow, then ask your first question"] as const;

/** Offered once the map first opens: picks an assistant, then hands over to the step-by-step guide. */
export function ConnectAiSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (provider: PreferredAi) => void;
}) {
  const theme = useTheme();
  const pickedRef = useRef<PreferredAi | null>(null);

  function openPicked() {
    const provider = pickedRef.current;
    pickedRef.current = null;
    if (provider) onPick(provider);
  }

  function pick(provider: PreferredAi) {
    pickedRef.current = provider;
    onClose();
    // iOS cannot show the guide until this pop-up has fully gone, so there it waits for onDismiss.
    if (Platform.OS !== "ios") openPicked();
  }

  return (
    <AppModal visible={visible} transparent animationType="slide" onClose={onClose} onDismiss={openPicked}>
      <View style={styles.root}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close" onPress={onClose} />
        <SafeAreaView edges={["bottom"]} style={[styles.sheet, { backgroundColor: theme.bg, borderColor: theme.accent }]}>
          <ScrollView contentContainerStyle={styles.body} bounces={false}>
            <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
              Add your AI
            </Text>
            <Text style={[styles.text, { color: theme.text }]}>
              Your AI finds places you’ll like and puts them on your map. Pick the one you use and we’ll show you what to tap.
            </Text>
            <View style={styles.steps}>
              {STEPS.map((step, index) => (
                <View key={step} style={styles.step}>
                  <Text style={[styles.number, { color: theme.accentInk, backgroundColor: theme.accent }]}>{index + 1}</Text>
                  <Text style={[styles.stepText, { color: theme.text }]}>{step}</Text>
                </View>
              ))}
            </View>
            {PREFERRED_AIS.map((provider) => (
              <Pressable
                key={provider}
                onPress={() => pick(provider)}
                accessibilityRole="button"
                accessibilityLabel={`${CHOICES[provider].name}. ${CHOICES[provider].plan}`}
                style={[styles.choice, { backgroundColor: theme.surface, borderColor: theme.hairline }]}
              >
                <AiBrandLogos provider={provider} size={26} color={theme.text} />
                <View style={styles.choiceText}>
                  <Text style={[styles.name, { color: theme.text }]}>{CHOICES[provider].name}</Text>
                  <Text style={[styles.plan, { color: theme.muted }]}>{CHOICES[provider].plan}</Text>
                </View>
                <Text style={[styles.arrow, { color: theme.accent }]}>›</Text>
              </Pressable>
            ))}
            <Pressable onPress={onClose} accessibilityRole="button" style={styles.later}>
              <Text style={[styles.laterText, { color: theme.muted }]}>Maybe later</Text>
            </Pressable>
            <Text style={[styles.plan, styles.centered, { color: theme.muted }]}>You can do this any time from Ask AI.</Text>
          </ScrollView>
        </SafeAreaView>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(15, 23, 42, 0.45)" },
  sheet: { maxHeight: "90%", borderTopWidth: 3 },
  body: { padding: 20, gap: 12 },
  title: { fontFamily: "Silkscreen_700Bold", fontSize: 22, lineHeight: 30 },
  text: { fontFamily: "System", fontSize: 16, lineHeight: 23 },
  steps: { gap: 8, marginVertical: 4 },
  step: { flexDirection: "row", alignItems: "center", gap: 10 },
  number: { width: 24, height: 24, lineHeight: 24, textAlign: "center", fontFamily: "PixelifySans_700Bold", fontSize: 14 },
  stepText: { flex: 1, fontFamily: "System", fontSize: 15, lineHeight: 21 },
  choice: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 60, paddingHorizontal: 14, borderWidth: 2, borderRadius: 2 },
  choiceText: { flex: 1 },
  name: { fontFamily: "PixelifySans_700Bold", fontSize: 17 },
  plan: { fontFamily: "System", fontSize: 13, lineHeight: 18 },
  arrow: { fontSize: 26 },
  later: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  laterText: { fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  centered: { textAlign: "center" },
});
