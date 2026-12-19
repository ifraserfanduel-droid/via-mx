import React, { useState } from "react";
import { matchIconKey } from "@via-mx/shared/icons/catalog";
import { FILTER_TAGS, QUICK_FILTER_TAGS, TAG_GROUPS, type TagGroup } from "@via-mx/shared/places/filter-tags";
import { priceMarks } from "@via-mx/shared/places/taxonomy";
import { activeFilterCount, emptyFilters, type MapFilters } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { StoredIcon, ViaIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

const GROUP_LABEL: Record<TagGroup, string> = {
  Dietary: "Dietary",
  "Food & Drink": "Food & Drink",
  "Vibe & Occasion": "Vibe",
  "Setting & Practical": "Setting",
  "Meal Time": "Meal Time",
  Cuisine: "Cuisine",
  "Place Type": "Place Type",
};

export function FilterSheet({
  visible,
  snapshot,
  filters,
  matchCount,
  onChange,
  onClose,
}: {
  visible: boolean;
  snapshot?: AtlasSnapshot | null;
  filters: MapFilters;
  matchCount: number;
  onChange: (filters: MapFilters) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [tagQuery, setTagQuery] = useState("");
  const needle = tagQuery.trim().toLowerCase();
  const total = snapshot?.places.length ?? matchCount;

  function toggleTag(tagId: string) {
    const tags = filters.tags.includes(tagId) ? filters.tags.filter((tag) => tag !== tagId) : [...filters.tags, tagId];
    onChange({ ...filters, tags });
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} accessibilityRole="button">
            <Text style={[styles.close, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>Close</Text>
          </Pressable>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>Filters</Text>
          <Pressable
            onPress={() => {
              onChange(emptyFilters);
              setTagQuery("");
            }}
            accessibilityRole="button"
          >
            <Text style={[styles.clear, { color: theme.brand, fontFamily: "SourceSans3_600SemiBold" }]}>Clear all</Text>
          </Pressable>
        </View>
        <Text style={[styles.meta, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
          Showing {matchCount} of {total} places. Every selected tag must match.
        </Text>
        <TextInput
          value={filters.query}
          onChangeText={(query) => onChange({ ...filters, query })}
          placeholder="Search places by name"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Filter places by name"
          style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "SourceSans3_400Regular" }]}
        />
        <TextInput
          value={tagQuery}
          onChangeText={setTagQuery}
          placeholder="Search tags"
          placeholderTextColor={theme.muted}
          style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "SourceSans3_400Regular" }]}
        />
        <ScrollView contentContainerStyle={styles.scroll}>
          {snapshot && snapshot.lists.length > 0 ? (
            <View style={styles.group}>
              <Text style={[styles.groupLabel, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>List</Text>
              <View style={styles.chipWrap}>
                {snapshot.lists.map((list) => (
                  <Chip
                    key={list.id}
                    label={list.name}
                    active={filters.listId === list.id}
                    icon={<StoredIcon value={list.emoji} size={16} />}
                    onPress={() => onChange({ ...filters, listId: filters.listId === list.id ? null : list.id })}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {snapshot?.map.kind === "trip" && snapshot.days.length > 0 ? (
            <View style={styles.group}>
              <Text style={[styles.groupLabel, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>Day</Text>
              <View style={styles.chipWrap}>
                {snapshot.days.map((day) => (
                  <Chip
                    key={day.id}
                    label={`Day ${day.dayNumber}`}
                    active={filters.dayId === day.id}
                    onPress={() => onChange({ ...filters, dayId: filters.dayId === day.id ? null : day.id })}
                  />
                ))}
              </View>
            </View>
          ) : null}
          <View style={styles.quickRow}>
            {QUICK_FILTER_TAGS.map((tag) => (
              <Chip key={tag.id} label={tag.label} active={filters.tags.includes(tag.id)} onPress={() => toggleTag(tag.id)} />
            ))}
          </View>
          {TAG_GROUPS.map((group) => {
            const tags = FILTER_TAGS.filter(
              (tag) => tag.group === group && (!needle || tag.label.toLowerCase().includes(needle) || tag.id.includes(needle)),
            );
            if (tags.length === 0) return null;
            return (
              <View key={group} style={styles.group}>
                <Text style={[styles.groupLabel, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>{GROUP_LABEL[group]}</Text>
                <View style={styles.chipWrap}>
                  {tags.map((tag) => {
                    const icon = matchIconKey(tag.id);
                    return (
                      <Chip
                        key={tag.id}
                        label={tag.label}
                        active={filters.tags.includes(tag.id)}
                        icon={icon ? <ViaIcon name={icon} size={14} /> : undefined}
                        onPress={() => toggleTag(tag.id)}
                      />
                    );
                  })}
                </View>
              </View>
            );
          })}
          <View style={styles.group}>
            <Text style={[styles.groupLabel, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>Price</Text>
            <View style={styles.chipWrap}>
              {[1, 2, 3, 4].map((level) => (
                <Chip
                  key={level}
                  label={priceMarks(level) ?? ""}
                  active={filters.price === level}
                  onPress={() => onChange({ ...filters, price: filters.price === level ? null : level })}
                />
              ))}
            </View>
          </View>
          <View style={styles.group}>
            <Text style={[styles.groupLabel, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>Visit status</Text>
            <View style={styles.chipWrap}>
              {(
                [
                  ["all", "All"],
                  ["unvisited", "Unvisited"],
                  ["visited", "Visited"],
                ] as const
              ).map(([value, label]) => (
                <Chip key={value} label={label} active={filters.visit === value} onPress={() => onChange({ ...filters, visit: value })} />
              ))}
            </View>
          </View>
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: theme.hairline }]}>
          <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>{activeFilterCount(filters)} active</Text>
          <Pressable onPress={onClose} accessibilityRole="button">
            <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.brand }}>
              Apply
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Chip({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: active ? theme.brand : theme.lilac,
          borderStyle: "dotted",
          backgroundColor: active ? `${theme.brand}14` : "transparent",
        },
      ]}
    >
      {icon}
      <Text style={{ color: active ? theme.brand : theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: { fontSize: 20 },
  close: { fontSize: 16 },
  clear: { fontSize: 15, borderBottomWidth: 2, paddingBottom: 1 },
  meta: { paddingHorizontal: 16, marginBottom: 8, fontSize: 14 },
  input: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  scroll: { paddingHorizontal: 16, paddingBottom: 24, gap: 16 },
  quickRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  group: { gap: 8 },
  groupLabel: { fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderTopWidth: 1,
  },
});
