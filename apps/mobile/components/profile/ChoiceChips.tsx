import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export function ChoiceChips({
  label,
  options,
  selected,
  onToggle,
  single = false,
}: {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onToggle: (option: string) => void;
  single?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const on = single ? selected[0] === option : selected.includes(option);
          return (
            <Pressable
              key={option}
              onPress={() => onToggle(option)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[styles.chip, { backgroundColor: on ? theme.accent : theme.map }]}
            >
              <Text style={{ color: on ? theme.accentInk : theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  label: { fontSize: 14, marginBottom: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
});