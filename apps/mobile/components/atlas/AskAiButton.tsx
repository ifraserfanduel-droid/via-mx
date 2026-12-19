import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

export function AskAiButton({ onPress, tucked }: { onPress: () => void; tucked?: boolean }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  if (tucked) return null;

  return (
    <View style={[styles.wrap, { bottom: 12 + insets.bottom }]} pointerEvents="box-none">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Ask AI"
        style={[styles.btn, { backgroundColor: theme.brand }]}
      >
        <ViaIcon name="ai" size={18} />
        <Text style={styles.label}>Ask AI</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 40,
  },
  btn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  label: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "SourceSans3_600SemiBold",
  },
});