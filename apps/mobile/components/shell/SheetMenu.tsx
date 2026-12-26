import { Pressable, StyleSheet, Text, View } from "react-native";

import { MenuIcon, type MenuIconName } from "@/components/shell/menu-icons";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

export type AtlasView = "local" | "trips" | "discover";

const OPTIONS: { id: AtlasView; label: string; icon: MenuIconName }[] = [
  { id: "local", label: "Cities", icon: "cities" },
  { id: "trips", label: "Trips", icon: "trips" },
  { id: "discover", label: "Discover", icon: "discover" },
];

/** The main menu, always the first row of the sheet. */
export function SheetMenu({
  value,
  onChange,
  onProfile,
}: {
  value: AtlasView;
  onChange: (view: AtlasView) => void;
  onProfile: () => void;
}) {
  const theme = useTheme();
  const items: { label: string; icon: MenuIconName; active: boolean; onPress: () => void }[] = [
    ...OPTIONS.map(({ id, label, icon }) => ({ label, icon, active: value === id, onPress: () => onChange(id) })),
    { label: "Profile", icon: "profile", active: false, onPress: onProfile },
  ];
  return (
    <View style={styles.row}>
      {items.map(({ label, icon, active, onPress }) => (
        <Pressable
          key={label}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityState={{ selected: active }}
          style={({ pressed }) => [
            styles.item,
            { borderColor: active ? theme.accent : theme.text, backgroundColor: active ? theme.accent : theme.surface },
            pixelPress(pressed, 1),
          ]}
        >
          <MenuIcon name={icon} color={active ? theme.accentInk : theme.text} />
          <Text style={[styles.label, { color: active ? theme.accentInk : theme.text }]} numberOfLines={1} adjustsFontSizeToFit>
            {label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  item: { flex: 1, height: 54, gap: 4, alignItems: "center", justifyContent: "center", borderRadius: 2, borderWidth: 2, paddingHorizontal: 4 },
  label: { fontFamily: "PixelifySans_600SemiBold", fontSize: 14 },
});
