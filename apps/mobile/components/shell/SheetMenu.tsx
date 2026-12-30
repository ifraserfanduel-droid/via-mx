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
  inside = false,
  onChange,
  onProfile,
}: {
  value: AtlasView;
  /** One city or trip is open, so its tab is outlined rather than filled. */
  inside?: boolean;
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
      {items.map(({ label, icon, active, onPress }) => {
        const filled = active && !inside;
        const ink = filled ? theme.accentInk : active ? theme.accent : theme.text;
        return (
          <Pressable
            key={label}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={({ pressed }) => [
              styles.item,
              { borderColor: active ? theme.accent : theme.text, backgroundColor: filled ? theme.accent : theme.surface },
              pixelPress(pressed, 1),
            ]}
          >
            <MenuIcon name={icon} color={ink} />
            <Text style={[styles.label, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit>
              {label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 6 },
  item: { flex: 1, height: 44, gap: 2, alignItems: "center", justifyContent: "center", borderRadius: 2, borderWidth: 2, paddingHorizontal: 4 },
  label: { fontFamily: "PixelifySans_600SemiBold", fontSize: 12 },
});
