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
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";
import { useTheme } from "@/providers/ThemeProvider";

function legendKeys(places: PlaceRecord[], lists: ListRecord[], countryCode: string | null): string[] {
  const counts = new Map<string, number>();
  for (const place of places) {
    const list = lists.find((item) => item.id === place.listId) ?? null;
    const view = placePinView(place, list, { countryCode });
    for (const slice of presentSlices(view.slices)) {
      counts.set(slice.key, (counts.get(slice.key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([key]) => key);
}

export function MapLegend({
  places,
  lists,
  countryCode,
  filters,
  onChange,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  countryCode?: string | null;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const keys = useMemo(() => legendKeys(places, lists, countryCode ?? null), [places, lists, countryCode]);
  const count = legendFilterCount(filters, keys);

  if (keys.length === 0) return null;

  return (
    <View>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        style={[
          styles.toggle,
          { backgroundColor: theme.bg, borderColor: theme.hairline },
          count > 0 ? { borderColor: theme.brand, borderWidth: 2 } : null,
        ]}
        accessibilityRole="button"
        accessibilityLabel={count > 0 ? `Map key, ${count} filters on` : "Map key"}
      >
        <ViaIcon name="map" size={22} />
        {count > 0 ? (
          <View style={[styles.badge, { backgroundColor: theme.brand }]}>
            <Text style={styles.badgeText}>{count}</Text>
          </View>
        ) : null}
      </Pressable>
      {open ? (
        <View style={[styles.panel, { backgroundColor: theme.bg, borderColor: theme.hairline }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {keys.map((key) => {
              const active = legendFilterActive(filters, key);
              const name = resolveIconKey(key);
              return (
                <Pressable
                  key={key}
                  onPress={() => onChange(toggleLegendFilter(filters, key))}
                  style={[
                    styles.chip,
                    { borderColor: active ? theme.brand : theme.hairline, backgroundColor: active ? `${theme.brand}22` : theme.bg },
                  ]}
                >
                  <ViaIcon name={name} size={18} />
                  <Text style={{ color: theme.text, fontSize: 12, fontFamily: "SourceSans3_400Regular" }}>{iconLabel(name)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {count > 0 ? (
            <Pressable onPress={() => onChange(clearLegendFilters(filters, keys))} style={styles.clear}>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 12 }}>Clear legend filters</Text>
            </Pressable>
          ) : null}
          <Text style={{ color: theme.muted, fontSize: 11, marginTop: 4, fontFamily: "SourceSans3_400Regular" }}>
            Tap an icon to quick-filter the map
          </Text>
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
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  panel: {
    marginTop: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 8,
    maxWidth: 280,
  },
  row: { gap: 8, paddingVertical: 4 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  clear: { marginTop: 6, alignSelf: "flex-start" },
});