import { Pressable, StyleSheet, Text } from "react-native";
import Animated, { FadeInDown, ReduceMotion } from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";

import { BRAND_PINK } from "@via-mx/shared/theme/tokens";

import type { WayBack } from "@/lib/map/way-back";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

/** Appears only when you can't see yourself on the map, and points the way back. */
export function LocationButton({ way, onPress }: { way: WayBack; onPress: () => void }) {
  const theme = useTheme();
  if (!way) return null;
  return (
    <Animated.View entering={FadeInDown.duration(180).reduceMotion(ReduceMotion.System)}>
      <Pressable
        testID="map-location"
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={way.kind === "away" ? `Go to my location, ${way.distance} away` : "Find me"}
        style={({ pressed }) => [styles.btn, pixelPress(pressed)]}
      >
        {way.kind === "away" ? (
          <Svg width={30} height={30} viewBox="0 0 24 24" style={{ transform: [{ rotate: `${way.turn}deg` }] }}>
            <Path d="M12 2l7 19-7-4.5L5 21z" stroke={theme.surface} strokeWidth={3} strokeLinejoin="round" />
            <Path d="M12 2l7 19-7-4.5L5 21z" fill={BRAND_PINK} />
          </Svg>
        ) : (
          <Svg width={28} height={28} viewBox="0 0 20 20" fill="none">
            {[{ color: theme.surface, width: 4 }, { color: BRAND_PINK, width: 1.8 }].map(({ color, width }) => (
              <G key={color} stroke={color} strokeWidth={width} strokeLinecap="round">
                <Circle cx={10} cy={10} r={3.25} />
                <Path d="M10 2.5v2.25M10 15.25V17.5M2.5 10h2.25M15.25 10H17.5" />
              </G>
            ))}
          </Svg>
        )}
        <Text numberOfLines={1} maxFontSizeMultiplier={1.2} style={[styles.label, { color: theme.text, textShadowColor: theme.surface }]}>
          {way.kind === "away" ? way.distance : "Find me"}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
  },
  label: { fontFamily: "System", fontSize: 15, fontWeight: "700", textShadowRadius: 5, textShadowOffset: { width: 0, height: 0 } },
});
