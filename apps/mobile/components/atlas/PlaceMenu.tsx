import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import type { PlaceMenu as SavedMenu } from "@/lib/sources/place-menu";
import { useTheme } from "@/providers/ThemeProvider";

export function PlaceMenu({ menu, onFindMenu }: { menu: SavedMenu | null; onFindMenu?: () => void }) {
  const theme = useTheme();
  const url = menu?.url;
  return (
    <View style={styles.wrap}>
      {menu?.text ? (
        <View style={[styles.card, { backgroundColor: theme.map }]}>
          <Text selectable style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 15, lineHeight: 24 }}>
            {menu.text}
          </Text>
        </View>
      ) : null}
      {!menu ? (
        <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>
          No menu saved yet. Your AI can look it up and save it here.
        </Text>
      ) : null}
      {url ? (
        <Pressable
          onPress={() => void Linking.openURL(url)}
          accessibilityRole="link"
          style={[styles.button, { backgroundColor: theme.accent, borderColor: theme.accent }]}
        >
          <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Open full menu</Text>
        </Pressable>
      ) : null}
      {onFindMenu ? (
        <Pressable onPress={onFindMenu} accessibilityRole="button" style={[styles.button, { borderColor: theme.hairline }]}>
          <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>
            {menu ? "Ask AI to update it" : "Ask AI to find the menu"}
          </Text>
        </Pressable>
      ) : null}
      {menu ? (
        <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 12 }}>
          Saved by an AI assistant. Check dishes, prices and allergens with the venue.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderRadius: 2, padding: 12 },
  button: { minHeight: 44, borderRadius: 2, borderWidth: 2, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
});
