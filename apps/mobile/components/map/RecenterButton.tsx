import { useRef } from "react";
import { Pressable, StyleSheet } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

export function RecenterButton({ onFit, onLocate }: { onFit: () => void; onLocate: () => void }) {
  const theme = useTheme();
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);

  function clearHold() {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Fit to pins. Hold for my location."
      onPress={() => {
        if (held.current) {
          held.current = false;
          return;
        }
        onFit();
      }}
      onPressIn={() => {
        held.current = false;
        holdTimer.current = setTimeout(() => {
          holdTimer.current = null;
          held.current = true;
          void onLocate();
        }, 500);
      }}
      onPressOut={clearHold}
      style={({ pressed }) => [styles.btn, { backgroundColor: theme.surface, borderColor: theme.text }, pixelPress(pressed)]}
    >
      <CrosshairIcon color={theme.text} />
    </Pressable>
  );
}

function CrosshairIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 20 20" fill="none">
      <Circle cx={10} cy={10} r={3.25} stroke={color} strokeWidth={1.6} />
      <Path d="M10 1.5v3.25M10 15.25V18.5M1.5 10h3.25M15.25 10H18.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 44,
    height: 44,
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
});