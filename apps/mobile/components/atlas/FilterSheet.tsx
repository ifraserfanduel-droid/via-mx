import { listLabel } from "@via-mx/shared/domain/filing";
import React, { useState, type ReactNode } from "react";
import { matchIconKey } from "@via-mx/shared/icons/catalog";
import { FILTER_TAGS, TAG_GROUPS, type TagGroup } from "@via-mx/shared/places/filter-tags";
import { priceMarks } from "@via-mx/shared/places/taxonomy";
import { emptyFilters, type MapFilters } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import { SafeAreaView } from "react-native-safe-area-context";

import { StoredIcon, ViaIcon } from "@/components/icons/ViaIcon";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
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
  const [sheetQuery, setSheetQuery] = useState("");
  const needle = sheetQuery.trim().toLowerCase();
  const total = snapshot?.places.length ?? matchCount;

  function toggleTag(tagId: string) {
    const tags = filters.tags.includes(tagId) ? filters.tags.filter((tag) => tag !== tagId) : [...filters.tags, tagId];
    onChange({ ...filters, tags });
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <View style={styles.backdrop}>
        <SafeAreaView style={[styles.sheet, { backgroundColor: theme.bg }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Filters</Text>
            <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
          </View>
          <ScrollView contentContainerStyle={styles.scroll}>
            <Text style={[styles.meta, { color: theme.muted, fontFamily: "System" }]}>
              Showing {matchCount} of {total} places. Every selected tag must match.
            </Text>
            <TextInput
              value={sheetQuery}
              onChangeText={(text) => {
                setSheetQuery(text);
                onChange({ ...filters, query: text });
              }}
              placeholder="Search places by name"
              placeholderTextColor={theme.muted}
              accessibilityLabel="Filter places by name"
              style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "System" }]}
            />
            {snapshot && snapshot.lists.length > 0 ? (
              <Section label="List" lilac={theme.lilac}>
                {snapshot.lists.map((list) => (
                  <TagLink
                    key={list.id}
                    active={filters.listId === list.id}
                    onPress={() => onChange({ ...filters, listId: filters.listId === list.id ? null : list.id })}
                  >
                    <StoredIcon value={list.emoji} size={16} /> {listLabel(list)}
                  </TagLink>
                ))}
              </Section>
            ) : null}
            {snapshot?.map.kind === "trip" && snapshot.days.length > 0 ? (
              <Section label="Day" lilac={theme.lilac}>
                {snapshot.days.map((day) => (
                  <TagLink
                    key={day.id}
                    active={filters.dayId === day.id}
                    onPress={() => onChange({ ...filters, dayId: filters.dayId === day.id ? null : day.id })}
                  >
                    Day {day.dayNumber}
                  </TagLink>
                ))}
              </Section>
            ) : null}
            {TAG_GROUPS.map((group) => {
              const tags = FILTER_TAGS.filter((tag) => tag.group === group).filter(
                (tag) => !needle || tag.label.toLowerCase().includes(needle) || tag.id.includes(needle),
              );
              if (tags.length === 0) return null;
              return (
                <Section key={group} label={GROUP_LABEL[group]} lilac={theme.lilac}>
                  {tags.map((tag) => {
                    const icon = matchIconKey(tag.id);
                    return (
                      <TagLink key={tag.id} active={filters.tags.includes(tag.id)} onPress={() => toggleTag(tag.id)}>
                        {icon ? <ViaIcon name={icon} size={14} /> : null} {tag.label}
                      </TagLink>
                    );
                  })}
                </Section>
              );
            })}
            <Section label="Price" lilac={theme.lilac}>
              {[1, 2, 3, 4].map((level) => (
                <TagLink
                  key={level}
                  active={filters.price === level}
                  onPress={() => onChange({ ...filters, price: filters.price === level ? null : level })}
                >
                  {priceMarks(level)}
                </TagLink>
              ))}
            </Section>
            <Section label="Visit status" lilac={theme.lilac}>
              {(
                [
                  ["all", "All"],
                  ["unvisited", "Unvisited"],
                  ["visited", "Visited"],
                ] as const
              ).map(([value, label]) => (
                <TagLink key={value} active={filters.visit === value} onPress={() => onChange({ ...filters, visit: value })}>
                  {label}
                </TagLink>
              ))}
            </Section>
            <Pressable
              onPress={() => {
                onChange(emptyFilters);
                setSheetQuery("");
              }}
              style={[styles.clearBtn, { borderColor: theme.hairline, backgroundColor: theme.bg }]}
              accessibilityRole="button"
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Clear all</Text>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </View>
    </AppModal>
  );
}

function Section({ label, lilac, children }: { label: string; lilac: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionLabel, { color: lilac, fontFamily: "PixelifySans_600SemiBold" }]}>{label}</Text>
      <View style={styles.tagRow}>{children}</View>
    </View>
  );
}

function TagLink({ active, onPress, children }: { active: boolean; onPress: () => void; children: ReactNode }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.tagLink}>
      <Text
        style={{
          color: active ? theme.accent : theme.text,
          fontFamily: active ? "PixelifySans_600SemiBold" : "System",
          fontSize: 14,
          textDecorationLine: "underline",
          textDecorationColor: active ? theme.accent : theme.hairline,
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)", justifyContent: "flex-end" },
  sheet: { maxHeight: "92%", borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.08)",
  },
  title: { fontSize: 20 },
  scroll: { padding: 16, paddingBottom: 32, gap: 16 },
  meta: { fontSize: 14 },
  input: {
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  section: { gap: 8 },
  sectionLabel: { fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tagLink: { paddingVertical: 2 },
  clearBtn: {
    alignSelf: "flex-start",
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 8,
  },
});