import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import {
  FILTER_TAGS,
  ICON_GROUPS,
  PIN_ICONS,
  TAG_GROUPS,
  normalizeTagSlug,
  priceMarks,
  tagLabel,
} from "@via-mx/shared/places/taxonomy";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { IconTile } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

export function PinIconPicker({ selectedId, onSelect }: { selectedId: string | null; onSelect: (id: string | null) => void }) {
  const theme = useTheme();
  return (
    <ScrollView style={styles.scrollMax} nestedScrollEnabled>
      {ICON_GROUPS.map((group) => (
        <View key={group} style={styles.group}>
          <Text style={[styles.groupLabel, { color: theme.muted, fontFamily: "PixelifySans_600SemiBold" }]}>{group}</Text>
          <View style={styles.iconRow}>
            {PIN_ICONS.filter((icon) => icon.group === group).map((icon) => {
              const active = selectedId === icon.id;
              return (
                <Pressable
                  key={icon.id}
                  onPress={() => onSelect(active ? null : icon.id)}
                  style={[styles.iconBtn, { backgroundColor: active ? theme.bg : theme.map, borderColor: active ? theme.accent : "transparent" }]}
                  accessibilityRole="button"
                  accessibilityLabel={icon.label}
                >
                  <IconTile name={resolveIconKey(icon.id)} size={22} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

export function ListEmojiPicker({ selected, onSelect }: { selected: string; onSelect: (emoji: string) => void }) {
  const theme = useTheme();
  return (
    <ScrollView style={styles.scrollMax} nestedScrollEnabled>
      {ICON_GROUPS.map((group) => (
        <View key={group} style={styles.group}>
          <Text style={[styles.groupLabel, { color: theme.muted, fontFamily: "PixelifySans_600SemiBold" }]}>{group}</Text>
          <View style={styles.iconRow}>
            {PIN_ICONS.filter((icon) => icon.group === group).map((icon) => {
              const active = resolveIconKey(selected) === icon.id;
              return (
                <Pressable
                  key={icon.id}
                  onPress={() => onSelect(icon.id)}
                  style={[styles.iconBtn, { backgroundColor: active ? theme.bg : theme.map, borderColor: active ? theme.accent : "transparent" }]}
                  accessibilityRole="button"
                >
                  <IconTile name={resolveIconKey(icon.id)} size={22} />
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

export function PricePicker({ value, onChange }: { value: number | null; onChange: (level: number | null) => void }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {[1, 2, 3, 4].map((level) => {
        const active = value === level;
        return (
          <Pressable
            key={level}
            onPress={() => onChange(active ? null : level)}
            style={[styles.chip, { backgroundColor: active ? theme.accent : theme.map }]}
            accessibilityRole="button"
          >
            <Text style={{ color: active ? theme.accentInk : theme.text, fontFamily: "PixelifySans_400Regular" }}>{priceMarks(level)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function TagPicker({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const theme = useTheme();
  const [custom, setCustom] = useState("");
  const known = new Set(FILTER_TAGS.map((tag) => tag.id));

  function toggle(id: string) {
    onChange(tags.includes(id) ? tags.filter((tag) => tag !== id) : [...tags, id]);
  }

  function addCustom() {
    const slug = normalizeTagSlug(custom);
    if (!slug || tags.includes(slug)) return;
    onChange([...tags, slug]);
    setCustom("");
  }

  return (
    <View style={styles.group}>
      {TAG_GROUPS.map((group) => (
        <View key={group} style={{ marginBottom: 8 }}>
          <Text style={[styles.groupLabel, { color: theme.muted, fontFamily: "PixelifySans_600SemiBold" }]}>{group}</Text>
          <View style={styles.row}>
            {FILTER_TAGS.filter((tag) => tag.group === group).slice(0, 12).map((tag) => {
              const active = tags.includes(tag.id);
              return (
                <Pressable
                  key={tag.id}
                  onPress={() => toggle(tag.id)}
                  style={[styles.tagChip, { backgroundColor: active ? theme.accent : theme.map }]}
                >
                  <Text style={{ color: active ? theme.accentInk : theme.text, fontSize: 12 }}>{tag.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
      {tags.filter((tag) => !known.has(tag)).map((tag) => (
        <Pressable key={tag} onPress={() => toggle(tag)} style={[styles.tagChip, { backgroundColor: theme.accent }]}>
          <Text style={{ color: theme.accentInk, fontSize: 12 }}>{tagLabel(tag)}</Text>
        </Pressable>
      ))}
      <View style={styles.customRow}>
        <TextInput
          value={custom}
          onChangeText={setCustom}
          placeholder="Custom tag"
          placeholderTextColor={theme.muted}
          style={[styles.customInput, { borderColor: theme.hairline, color: theme.text }]}
        />
        <Pressable onPress={addCustom} style={[styles.chip, { backgroundColor: theme.map }]}>
          <Text style={{ color: theme.text }}>Add</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollMax: { maxHeight: 200 },
  group: { marginBottom: 8 },
  groupLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8, marginBottom: 6 },
  iconRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  iconBtn: { width: 40, height: 40, borderRadius: 2, alignItems: "center", justifyContent: "center", borderWidth: 2 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  tagChip: { borderRadius: 2, paddingHorizontal: 10, paddingVertical: 6, marginRight: 6, marginBottom: 6 },
  customRow: { flexDirection: "row", gap: 8, alignItems: "center", marginTop: 4 },
  customInput: { flex: 1, borderWidth: 2, borderRadius: 2, paddingHorizontal: 10, paddingVertical: 8, fontFamily: "PixelifySans_400Regular" },
});