import { useRef } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

export function RecenterButton({ onFit, onLocate }: { onFit: () => void; onLocate: () => void }) {
  const theme = useTheme();
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearHold() {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Recenter map. Hold to use your location."
      onPress={() => onFit()}
      onPressIn={() => {
        holdTimer.current = setTimeout(() => {
          holdTimer.current = null;
          void onLocate();
        }, 500);
      }}
      onPressOut={clearHold}
      style={[styles.btn, { backgroundColor: theme.bg, borderColor: theme.hairline }]}
    >
      <View style={styles.inner}>
        <ViaIcon name="boot" size={20} />
        <Text style={[styles.label, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>Recenter</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  inner: { flexDirection: "row", alignItems: "center", gap: 6 },
  label: { fontSize: 13 },
});