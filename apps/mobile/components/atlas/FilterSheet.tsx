import React, { useState } from "react";
import { FILTER_TAGS, QUICK_FILTER_TAGS, TAG_GROUPS, type TagGroup } from "@via-mx/shared/places/filter-tags";
import { activeFilterCount, type MapFilters } from "@via-mx/shared/domain/filters";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
  filters,
  matchCount,
  onChange,
  onClose,
}: {
  visible: boolean;
  filters: MapFilters;
  matchCount: number;
  onChange: (filters: MapFilters) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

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
            onPress={() => onChange({ ...filters, tags: [], visit: "all", listId: null, dayId: null, price: null, query: "" })}
            accessibilityRole="button"
          >
            <Text style={[styles.clear, { color: theme.rose, fontFamily: "SourceSans3_600SemiBold" }]}>Clear all</Text>
          </Pressable>
        </View>
        <Text style={[styles.meta, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
          {matchCount} places · Every selected tag must match
        </Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search tags"
          placeholderTextColor={theme.muted}
          style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "SourceSans3_400Regular" }]}
        />
        <ScrollView contentContainerStyle={styles.scroll}>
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
                  {tags.map((tag) => (
                    <Chip key={tag.id} label={tag.label} active={filters.tags.includes(tag.id)} onPress={() => toggleTag(tag.id)} />
                  ))}
                </View>
              </View>
            );
          })}
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: theme.hairline }]}>
          <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>{activeFilterCount(filters)} active</Text>
          <Pressable onPress={onClose} accessibilityRole="button">
            <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.rose }}>
              Apply
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.chip,
        {
          borderColor: active ? theme.rose : theme.lilac,
          borderStyle: "dotted",
          backgroundColor: active ? `${theme.rose}14` : "transparent",
        },
      ]}
    >
      <Text style={{ color: active ? theme.rose : theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>{label}</Text>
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
  },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderTopWidth: 1,
  },
});