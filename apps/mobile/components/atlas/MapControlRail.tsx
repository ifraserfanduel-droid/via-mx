import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import type { PreferredAi } from "@via-mx/shared/ai/launch";

import { AskAiButton } from "@/components/atlas/AskAiButton";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

export function MapControlRail({
  style,
  tucked,
  onAskAi,
  preferredAi = null,
  showPing,
  pingBusy,
  onPing,
  onShareLocation,
}: {
  style?: StyleProp<ViewStyle>;
  tucked?: boolean;
  onAskAi: () => void;
  preferredAi?: PreferredAi | null;
  showPing?: boolean;
  pingBusy?: boolean;
  onPing?: () => void;
  onShareLocation?: () => void;
}) {
  const theme = useTheme();
  if (tucked) return null;

  return (
    <View style={[styles.rail, style]} pointerEvents="box-none">
      {onShareLocation ? (
        <Pressable onPress={onShareLocation} style={({ pressed }) => [styles.float, { backgroundColor: theme.bg, borderColor: theme.text }, pixelPress(pressed)]} accessibilityRole="button">
          <Text style={[styles.floatLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Share location</Text>
        </Pressable>
      ) : null}
      <AskAiButton onPress={onAskAi} preferredAi={preferredAi} />
      {showPing && onPing ? (
        <Pressable
          onPress={onPing}
          disabled={pingBusy}
          style={({ pressed }) => [styles.float, { backgroundColor: theme.bg, borderColor: theme.accent, opacity: pingBusy ? 0.6 : 1 }, pixelPress(pressed)]}
          accessibilityRole="button"
        >
          <Text style={[styles.floatLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Ping</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { alignItems: "flex-end", gap: 8, zIndex: 40 },
  float: {
    borderRadius: 2,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
  floatLabel: { fontSize: 12 },
});