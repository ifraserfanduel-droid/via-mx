import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

const PIN = 26;

/** Setup drawn as a short trip: a pin hops from stop to stop and ends at your map. */
export function RouteProgress({ step, steps }: { step: number; steps: number }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const at = useSharedValue(0);
  useEffect(() => {
    at.value = withSpring(step / steps, { damping: 14, reduceMotion: ReduceMotion.System });
  }, [at, step, steps]);
  const pin = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * (width - PIN) }] }));
  const line = useAnimatedStyle(() => ({ width: at.value * (width - PIN) }));

  return (
    <View
      style={styles.route}
      accessible
      accessibilityLabel={`Step ${step + 1} of ${steps}`}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View style={[styles.line, styles.wholeLine, { backgroundColor: theme.map }]} />
      <Animated.View style={[styles.line, { backgroundColor: theme.accent }, line]} />
      {Array.from({ length: steps }, (_, index) => (
        <View
          key={index}
          style={[
            styles.stop,
            { left: (index / steps) * Math.max(0, width - PIN) + PIN / 2 - 5, backgroundColor: index <= step ? theme.accent : theme.map },
          ]}
        />
      ))}
      <View style={styles.end}>
        <ViaIcon name="map" size={PIN} />
      </View>
      <Animated.View style={[styles.pin, pin]}>
        <ViaIcon name="pin" size={PIN} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  route: { height: 44 },
  line: { position: "absolute", left: PIN / 2, bottom: 8, height: 4 },
  wholeLine: { right: PIN / 2 },
  stop: { position: "absolute", bottom: 5, width: 10, height: 10 },
  end: { position: "absolute", right: 0, bottom: 0 },
  pin: { position: "absolute", left: 0, bottom: 14 },
});
