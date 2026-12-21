import { useEffect, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from "react-native";

import type { PreferredAi } from "@via-mx/shared/ai/launch";

import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { ViaIcon } from "@/components/icons/ViaIcon";
import { IconPaintOverrides } from "@/components/icons/paint";
import { pixelPress } from "@/lib/ui/pixel-press";

const BRAND = "#E54877";
const BORDER = "#A53456";

/** The sparkle rests, then jumps up in size for a moment, like a two-frame sprite. */
const TWINKLE_REST_MS = 2000;
const TWINKLE_HOLD_MS = 280;
const TWINKLE_SCALE = 1.25;

function useTwinkle(): Animated.AnimatedInterpolation<number> {
  const [frame] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let cancelled = false;
    let loop: Animated.CompositeAnimation | null = null;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced || cancelled) return;
      loop = Animated.loop(
        Animated.sequence([
          Animated.delay(TWINKLE_REST_MS),
          Animated.timing(frame, { toValue: 1, duration: 0, useNativeDriver: true }),
          Animated.delay(TWINKLE_HOLD_MS),
          Animated.timing(frame, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => {
      cancelled = true;
      loop?.stop();
    };
  }, [frame]);
  return frame.interpolate({ inputRange: [0, 1], outputRange: [1, TWINKLE_SCALE] });
}

export function AskAiButton({
  onPress,
  style,
  preferredAi = null,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  preferredAi?: PreferredAi | null;
}) {
  const sparkleScale = useTwinkle();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Ask AI"
      style={({ pressed }) => [styles.btn, style, pixelPress(pressed)]}
    >
      <Animated.View style={{ transform: [{ scale: sparkleScale }] }}>
        <IconPaintOverrides overrides={{ ochre: "#fff" }}>
          <ViaIcon name="ai" size={18} />
        </IconPaintOverrides>
      </Animated.View>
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
    borderRadius: 2,
    borderWidth: 2,
    borderColor: BORDER,
    backgroundColor: BRAND,
    shadowColor: BORDER,
    shadowOpacity: 1,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
  label: {
    color: "#fff",
    fontSize: 15,
    fontFamily: "PixelifySans_700Bold",
    letterSpacing: 0.15,
  },
});