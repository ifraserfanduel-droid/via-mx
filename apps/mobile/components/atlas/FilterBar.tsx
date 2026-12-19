import { useState } from "react";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { QUICK_FILTER_TAGS } from "@via-mx/shared/places/filter-tags";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { FilterSheet } from "@/components/atlas/FilterSheet";
import { useTheme } from "@/providers/ThemeProvider";

export function FilterBar({
  snapshot,
  filters,
  onChange,
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const shown = visiblePlaces(snapshot, filters);
  const count = activeFilterCount(filters);

  function toggleTag(tag: string) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag];
    onChange({ ...filters, tags });
  }

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          style={[styles.chip, chipStyle(count > 0, theme)]}
        >
          <Text style={[styles.chipLabel, { color: count > 0 ? "#F7F3EC" : theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>
            Filter{count > 0 ? ` · ${count}` : ""}
          </Text>
        </Pressable>
        {QUICK_FILTER_TAGS.map((tag) => {
          const active = filters.tags.includes(tag.id);
          return (
            <Pressable key={tag.id} onPress={() => toggleTag(tag.id)} accessibilityRole="button" style={[styles.chip, chipStyle(active, theme)]}>
              <Text style={[styles.chipLabel, { color: active ? "#F7F3EC" : theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>{tag.label}</Text>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => onChange({ ...filters, visit: filters.visit === "unvisited" ? "all" : "unvisited" })}
          accessibilityRole="button"
          style={[styles.chip, chipStyle(filters.visit === "unvisited", theme)]}
        >
          <Text
            style={[
              styles.chipLabel,
              { color: filters.visit === "unvisited" ? "#F7F3EC" : theme.text, fontFamily: "SourceSans3_600SemiBold" },
            ]}
          >
            Unvisited
          </Text>
        </Pressable>
      </ScrollView>
      {count > 0 ? (
        <View style={styles.summary}>
          <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 12 }}>
            Showing {shown.length} of {snapshot.places.length}
          </Text>
          <Pressable onPress={() => onChange(emptyFilters)} accessibilityRole="button">
            <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 12 }}>Clear</Text>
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

function chipStyle(active: boolean, theme: { text: string; hairline: string; bg: string }) {
  return {
    borderColor: active ? theme.text : theme.hairline,
    backgroundColor: active ? theme.text : theme.bg,
  };
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6, paddingHorizontal: 12, paddingVertical: 8 },
  chip: {
    height: 32,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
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
