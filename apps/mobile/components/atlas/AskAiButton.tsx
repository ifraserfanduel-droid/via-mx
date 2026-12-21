import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";

import type { PreferredAi } from "@via-mx/shared/ai/launch";

import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { ViaIcon } from "@/components/icons/ViaIcon";
import { IconPaintOverrides } from "@/components/icons/paint";

const BRAND = "#E54877";
const BORDER = "#A53456";

export function AskAiButton({
  onPress,
  style,
  preferredAi = null,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  preferredAi?: PreferredAi | null;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Ask AI"
      style={[styles.btn, style]}
    >
      <IconPaintOverrides overrides={{ ochre: "#fff" }}>
        <ViaIcon name="ai" size={18} />
      </IconPaintOverrides>
      {preferredAi ? <AiBrandLogos size={14} provider={preferredAi} /> : null}
      <Text style={styles.label}>Ask AI</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7.2,
    minHeight: 44,
    paddingHorizontal: 16.8,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: BRAND,
    shadowColor: BRAND,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  label: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "PixelifySans_700Bold",
    letterSpacing: 0.15,
  },
});