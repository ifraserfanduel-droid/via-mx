import { useMemo, useState } from "react";
import {
  clearLegendFilters,
  legendFilterActive,
  legendFilterCount,
  legendFilterTag,
  toggleLegendFilter,
  type MapFilters,
} from "@via-mx/shared/domain/filters";
import { presentSlices } from "@via-mx/shared/icons/present";
import { placePinView } from "@via-mx/shared/places/pin-view";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";

import { IconTile, ViaIcon } from "@/components/icons/ViaIcon";
import { iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";

const INK = "#1F1D20";
const INK_TEXT = "#F7F3EC";

function legendKeys(places: PlaceRecord[], lists: ListRecord[], countryCode: string | null): string[] {
  const counts = new Map<string, number>();
  for (const place of places) {
    const list = lists.find((item) => item.id === place.listId) ?? null;
    const view = placePinView(place, list, { countryCode });
    for (const slice of presentSlices(view.slices)) {
      counts.set(slice.key, (counts.get(slice.key) ?? 0) + slice.weight);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([key]) => key);
}

export function MapLegend({
  places,
  lists,
  countryCode,
  filters,
  onChange,
  style,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  countryCode?: string | null;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [open, setOpen] = useState(false);
  const keys = useMemo(() => legendKeys(places, lists, countryCode ?? null), [places, lists, countryCode]);
  const count = legendFilterCount(filters, keys);

  if (keys.length === 0) return null;

  return (
    <View style={style} pointerEvents="box-none">
      <Pressable
        onPress={() => setOpen((value) => !value)}
        style={[
          styles.toggle,
          count > 0 ? styles.toggleActive : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={count > 0 ? `Map key, ${count} filters on` : "Map key"}
      >
        <ViaIcon name="map" size={22} />
        {count > 0 ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{count}</Text>
          </View>
        ) : null}
      </Pressable>
      {open ? (
        <View style={styles.panel}>
          <ScrollView style={styles.panelScroll} nestedScrollEnabled>
            {keys.map((key) => {
              const active = legendFilterActive(filters, key);
              const name = resolveIconKey(key);
              const label = iconLabel(name);
              const tag = legendFilterTag(key);
              return (
                <Pressable
                  key={key}
                  onPress={() => onChange(toggleLegendFilter(filters, tag))}
                  style={[styles.row, active ? styles.rowActive : styles.rowIdle]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <IconTile name={name} size={18} />
                  <Text style={[styles.rowLabel, { color: active ? INK_TEXT : INK, fontFamily: "PixelifySans_600SemiBold" }]}>{label}</Text>
                </Pressable>
              );
            })}
            {count > 0 ? (
              <Pressable onPress={() => onChange(clearLegendFilters(filters, keys))} style={styles.clearRow} accessibilityRole="button">
                <Text style={{ color: INK, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Clear</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  toggleActive: { borderWidth: 2, borderColor: "#E54877" },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E54877",
  },
  badgeText: { color: "#fff", fontSize: 11, fontFamily: "PixelifySans_600SemiBold" },
  panel: {
    position: "absolute",
    bottom: 48,
    left: 0,
    minWidth: 168,
    maxWidth: 256,
    maxHeight: 280,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.97)",
    padding: 6,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  panelScroll: { maxHeight: 268 },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 4,
  },
  rowActive: { borderColor: INK, backgroundColor: INK },
  rowIdle: { borderColor: "rgba(0,0,0,0.1)", backgroundColor: "#fff" },
  rowLabel: { fontSize: 14, flexShrink: 1 },
  clearRow: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});