import { useState } from "react";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters, type RecentPlaceIds } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { QUICK_FILTER_TAGS } from "@via-mx/shared/places/filter-tags";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Svg, { Circle, Path } from "react-native-svg";

import type { ThemeTokens } from "@via-mx/shared/theme/tokens";

import { FilterSheet } from "@/components/atlas/FilterSheet";
import { NEW_BLUE } from "@/components/atlas/PlacePin";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

const RECENT_FILTERS = [
  { id: "new", label: "New" },
  { id: "ask", label: "Latest ask" },
] as const;

export function FilterBar({
  snapshot,
  filters,
  onChange,
  filterSheetOpen,
  onFilterSheetOpenChange,
}: {
  snapshot: AtlasSnapshot & { recentIds: RecentPlaceIds };
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
  /** When set, filter sheet open state is controlled by the parent (for Android back). */
  filterSheetOpen?: boolean;
  onFilterSheetOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = filterSheetOpen ?? internalOpen;
  const setOpen = onFilterSheetOpenChange ?? setInternalOpen;
  const shown = visiblePlaces(snapshot, filters);
  const count = activeFilterCount(filters);
  const theme = useTheme();

  function toggleTag(tag: string) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag];
    onChange({ ...filters, tags });
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={({ pressed }) => [styles.chip, chipStyle(count > 0, theme), pixelPress(pressed, 1)]}>
          <SlidersIcon color={count > 0 ? theme.accentInk : theme.text} />
          <Text style={[styles.chipLabel, { color: count > 0 ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>
            Filter{count > 0 ? ` · ${count}` : ""}
          </Text>
        </Pressable>
        {RECENT_FILTERS.map(({ id, label }) => {
          const active = filters.recent === id;
          const total = snapshot.places.filter((place) => snapshot.recentIds[id].has(place.id)).length;
          if (total === 0 && !active) return null;
          return (
            <Pressable
              key={id}
              onPress={() => onChange({ ...filters, recent: active ? null : id })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: NEW_BLUE, backgroundColor: active ? NEW_BLUE : theme.surface },
                pixelPress(pressed, 1),
              ]}
            >
              <Text style={[styles.chipLabel, { color: active ? "#fff" : theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>
                {label} <Text style={styles.chipCount}>{total}</Text>
              </Text>
            </Pressable>
          );
        })}
        {QUICK_FILTER_TAGS.map((tag) => {
          const active = filters.tags.includes(tag.id);
          return (
            <Pressable key={tag.id} onPress={() => toggleTag(tag.id)} accessibilityRole="button" style={({ pressed }) => [styles.chip, chipStyle(active, theme), pixelPress(pressed, 1)]}>
              <Text style={[styles.chipLabel, { color: active ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{tag.label}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => onChange({ ...filters, visit: filters.visit === "unvisited" ? "all" : "unvisited" })}
          accessibilityRole="button"
          style={({ pressed }) => [styles.chip, chipStyle(filters.visit === "unvisited", theme), pixelPress(pressed, 1)]}
        >
          <Text
            style={[
              styles.chipLabel,
              { color: filters.visit === "unvisited" ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold" },
            ]}
          >
            Unvisited
          </Text>
        </Pressable>
      </ScrollView>
      {count > 0 ? (
        <View style={styles.summary}>
          <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 12 }}>
            Showing {shown.length} of {snapshot.places.length}
          </Text>
          <Pressable onPress={() => onChange(emptyFilters)} accessibilityRole="button">
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 12 }}>Clear</Text>
          </Pressable>
        </View>
      ) : null}
      <FilterSheet
        visible={open}
        snapshot={snapshot}
        filters={filters}
        matchCount={shown.length}
        onChange={onChange}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

function chipStyle(active: boolean, theme: ThemeTokens) {
  return { borderColor: theme.text, backgroundColor: active ? theme.accent : theme.surface };
}

function SlidersIcon({ color }: { color: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path d="M4 7h16M4 17h16" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Circle cx={9} cy={7} r={2.2} fill={color} />
      <Circle cx={15} cy={17} r={2.2} fill={color} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  chip: {
    height: 32,
    flexShrink: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 2,
    borderWidth: 2,
    paddingHorizontal: 12,
  },
  chipLabel: { fontSize: 12 },
  chipCount: { fontFamily: "System", fontWeight: "700" },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
});