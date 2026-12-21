import { useState } from "react";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { QUICK_FILTER_TAGS } from "@via-mx/shared/places/filter-tags";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

import { FilterSheet } from "@/components/atlas/FilterSheet";

const INK = "#1F1D20";
const INK_TEXT = "#F7F3EC";
const CHIP_BORDER = "rgba(0,0,0,0.1)";
const CHIP_TEXT = "#18181B";

export function FilterBar({
  snapshot,
  filters,
  onChange,
  filterSheetOpen,
  onFilterSheetOpenChange,
}: {
  snapshot: AtlasSnapshot;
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

  function toggleTag(tag: string) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag];
    onChange({ ...filters, tags });
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={[styles.chip, chipStyle(count > 0)]}>
          <SlidersIcon color={count > 0 ? INK_TEXT : CHIP_TEXT} />
          <Text style={[styles.chipLabel, { color: count > 0 ? INK_TEXT : CHIP_TEXT, fontFamily: "PixelifySans_600SemiBold" }]}>
            Filter{count > 0 ? ` · ${count}` : ""}
          </Text>
        </Pressable>
        {QUICK_FILTER_TAGS.map((tag) => {
          const active = filters.tags.includes(tag.id);
          return (
            <Pressable key={tag.id} onPress={() => toggleTag(tag.id)} accessibilityRole="button" style={[styles.chip, chipStyle(active)]}>
              <Text style={[styles.chipLabel, { color: active ? INK_TEXT : CHIP_TEXT, fontFamily: "PixelifySans_600SemiBold" }]}>{tag.label}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => onChange({ ...filters, visit: filters.visit === "unvisited" ? "all" : "unvisited" })}
          accessibilityRole="button"
          style={[styles.chip, chipStyle(filters.visit === "unvisited")]}
        >
          <Text
            style={[
              styles.chipLabel,
              { color: filters.visit === "unvisited" ? INK_TEXT : CHIP_TEXT, fontFamily: "PixelifySans_600SemiBold" },
            ]}
          >
            Unvisited
          </Text>
        </Pressable>
      </ScrollView>
      {count > 0 ? (
        <View style={styles.summary}>
          <Text style={{ color: "#64748b", fontFamily: "PixelifySans_400Regular", fontSize: 12 }}>
            Showing {shown.length} of {snapshot.places.length}
          </Text>
          <Pressable onPress={() => onChange(emptyFilters)} accessibilityRole="button">
            <Text style={{ color: INK, fontFamily: "PixelifySans_600SemiBold", fontSize: 12 }}>Clear</Text>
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

function chipStyle(active: boolean) {
  return active
    ? { borderColor: INK, backgroundColor: INK }
    : { borderColor: CHIP_BORDER, backgroundColor: "#fff" };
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
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  chipLabel: { fontSize: 12 },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
});