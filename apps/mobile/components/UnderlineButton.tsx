import { Pressable, Text, type PressableProps, StyleSheet } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

type Variant = "primary" | "secondary";

export function UnderlineButton({
  label,
  variant = "primary",
  disabled,
  ...props
}: PressableProps & { label: string; variant?: Variant }) {
  const theme = useTheme();
  const color = variant === "primary" ? theme.accent : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      style={({ pressed }) => [styles.base, pressed && !disabled ? styles.pressed : null, disabled ? styles.disabled : null]}
      {...props}
    >
      <Text style={[styles.label, { color, borderBottomColor: color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: "600",
    borderBottomWidth: 2,
    paddingBottom: 2,
  },
  pressed: {
    opacity: 0.75,
  },
  disabled: {
    opacity: 0.45,
  },
});