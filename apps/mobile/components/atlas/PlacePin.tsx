import { StyleSheet, Text, View } from "react-native";

import type { PlaceRecord } from "@via-mx/shared/domain/types";

import { useTheme } from "@/providers/ThemeProvider";

export function PlacePin({ place, selected }: { place: PlaceRecord; selected: boolean }) {
  const theme = useTheme();
  const label = (place.icon ?? "pin").slice(0, 2).toUpperCase();

  return (
    <View
      style={[
        styles.pin,
        {
          backgroundColor: theme.map,
          borderColor: selected ? theme.rose : theme.hairline,
        },
      ]}
    >
      <Text style={[styles.glyph, { color: selected ? theme.rose : theme.text }]}>{label}</Text>
      <View style={[styles.underline, { backgroundColor: selected ? theme.rose : theme.hairline }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  pin: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  glyph: {
    fontSize: 11,
    fontWeight: "700",
    fontFamily: "SourceSans3_600SemiBold",
  },
  underline: {
    position: "absolute",
    bottom: 4,
    height: 2,
    width: 16,
    borderRadius: 1,
  },
});