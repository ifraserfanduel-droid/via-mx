import { Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export type AtlasView = "local" | "trips" | "discover";

export function AtlasViewTabs({ value, onChange }: { value: AtlasView; onChange: (view: AtlasView) => void }) {
  const theme = useTheme();
  const options: { id: AtlasView; label: string }[] = [
    { id: "local", label: "Cities" },
    { id: "trips", label: "Trips" },
    { id: "discover", label: "Discover" },
  ];
  return (
    <View style={[styles.row, { borderBottomColor: theme.hairline }]}>
      {options.map((option) => {
        const active = value === option.id;
        return (
          <Pressable key={option.id} onPress={() => onChange(option.id)} style={styles.tab} accessibilityRole="tab">
            <Text
              style={{
                color: active ? theme.text : theme.muted,
                fontFamily: active ? "PixelifySans_600SemiBold" : "PixelifySans_400Regular",
                fontSize: 15,
                borderBottomWidth: active ? 2 : 0,
                borderBottomColor: theme.accent,
                paddingBottom: 6,
              }}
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
  row: { flexDirection: "row", gap: 20, paddingHorizontal: 16, borderBottomWidth: 1 },
  tab: { paddingTop: 4 },
});