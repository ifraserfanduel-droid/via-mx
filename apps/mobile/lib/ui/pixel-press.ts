import type { ViewStyle } from "react-native";

/**
 * Press feedback for the 8-bit buttons: while held, the button drops down and right into its own
 * hard shadow, which collapses to nothing. Returns null when not pressed so it is safe to spread
 * last in a style array.
 */
export function pixelPress(pressed: boolean, offset = 2): ViewStyle | null {
  if (!pressed) return null;
  return {
    transform: [{ translateX: offset }, { translateY: offset }],
    shadowOffset: { width: 0, height: 0 },
  };
}
