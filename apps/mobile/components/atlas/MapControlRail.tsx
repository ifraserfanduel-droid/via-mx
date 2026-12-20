import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { AskAiButton } from "@/components/atlas/AskAiButton";
import { useTheme } from "@/providers/ThemeProvider";

export function MapControlRail({
  style,
  tucked,
  onAskAi,
  showPing,
  pingBusy,
  onPing,
  onShareLocation,
}: {
  style?: StyleProp<ViewStyle>;
  tucked?: boolean;
  onAskAi: () => void;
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
        <Pressable onPress={onShareLocation} style={[styles.float, { backgroundColor: theme.bg, borderColor: theme.hairline }]} accessibilityRole="button">
          <Text style={[styles.floatLabel, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>Share location</Text>
        </Pressable>
      ) : null}
      <AskAiButton onPress={onAskAi} />
      {showPing && onPing ? (
        <Pressable
          onPress={onPing}
          disabled={pingBusy}
          style={[styles.float, { backgroundColor: theme.bg, borderColor: theme.hairline, opacity: pingBusy ? 0.6 : 1 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.floatLabel, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>Ping</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { alignItems: "flex-end", gap: 8, zIndex: 40 },
  float: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  floatLabel: { fontSize: 12 },
});