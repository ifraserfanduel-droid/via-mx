import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export function UnderlineTabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (id: T) => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {options.map((option) => {
        const active = option.id === value;
        return (
          <Pressable key={option.id} onPress={() => onChange(option.id)} style={styles.tab} accessibilityRole="tab">
            <Text
              style={[
                styles.label,
                {
                  color: active ? theme.text : theme.muted,
                  fontFamily: active ? "PixelifySans_600SemiBold" : "PixelifySans_400Regular",
                  borderBottomColor: active ? theme.accent : "transparent",
                },
              ]}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 16,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  tab: {
    paddingVertical: 6,
  },
  label: {
    fontSize: 15,
    borderBottomWidth: 2,
    paddingBottom: 4,
  },
});