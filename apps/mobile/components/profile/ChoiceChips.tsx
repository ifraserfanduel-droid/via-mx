import type { IconName } from "@via-mx/shared/icons/catalog";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

export function ChoiceChips({
  label,
  options,
  selected,
  onToggle,
  single = false,
  icons,
}: {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onToggle: (option: string) => void;
  single?: boolean;
  /** Draws bigger chips with an icon in front of each option listed here. */
  icons?: Partial<Record<string, IconName>>;
}) {
  const theme = useTheme();
  return (
    <View style={styles.wrap}>
      <Text style={[styles.label, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{label}</Text>
      <View style={styles.row}>
        {options.map((option) => {
          const on = single ? selected[0] === option : selected.includes(option);
          const icon = icons?.[option];
          return (
            <Pressable
              key={option}
              onPress={() => onToggle(option)}
              accessibilityRole="button"
              accessibilityLabel={option}
              accessibilityState={{ selected: on }}
              style={[styles.chip, icons && styles.bigChip, { backgroundColor: on ? theme.accent : theme.map }]}
            >
              {icon ? <ViaIcon name={icon} size={22} /> : null}
              <Text style={{ color: on ? theme.accentInk : theme.text, fontFamily: "System", fontSize: 14 }}>{option}</Text>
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
  bigChip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44 },
  chip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
});