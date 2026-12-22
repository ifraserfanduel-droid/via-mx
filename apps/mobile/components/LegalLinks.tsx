import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { webAppOrigin } from "@/lib/env-web";
import { useTheme } from "@/providers/ThemeProvider";

const PAGES = [
  { path: "terms", label: "Terms" },
  { path: "privacy", label: "Privacy" },
  { path: "support", label: "Support" },
];

export function LegalLinks() {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {PAGES.map((page) => (
        <Pressable
          key={page.path}
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`${webAppOrigin()}/${page.path}`)}
        >
          <Text style={[styles.link, { color: theme.muted }]}>{page.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", justifyContent: "center", gap: 24, marginTop: 12 },
  link: { fontSize: 14, textDecorationLine: "underline", fontFamily: "PixelifySans_400Regular" },
});
