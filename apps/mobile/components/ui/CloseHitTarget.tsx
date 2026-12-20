import { Keyboard, Pressable, Text, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

/** Extra touch area beyond the visible label (iOS HIG / Material comfort). */
const HIT_SLOP = { top: 12, bottom: 12, left: 16, right: 16 };

/**
 * Modal/sheet close control with a full 44×44pt target. Dismisses the keyboard first so
 * the first tap is not swallowed when a TextInput still has focus (common on Android).
 */
export function CloseHitTarget({
  onPress,
  label = "Close",
  textStyle,
  style,
}: {
  onPress: () => void;
  label?: string;
  textStyle?: StyleProp<TextStyle>;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={() => {
        Keyboard.dismiss();
        onPress();
      }}
      hitSlop={HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        {
          minWidth: 44,
          minHeight: 44,
          justifyContent: "center",
          alignItems: "flex-end",
          paddingHorizontal: 4,
        },
        style,
      ]}
    >
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  );
}