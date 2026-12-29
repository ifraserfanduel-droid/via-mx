import {
  addSlice,
  bumpSlice,
  effectiveComposition,
  type CompositionSlice,
} from "@via-mx/shared/places/composition";
import { localizeComposition, mapEmojiContext, type MapEmojiContext } from "@via-mx/shared/places/locale";
import { PIN_ICONS, iconLabel } from "@via-mx/shared/places/taxonomy";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import type { PlaceRecord } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScrollView as SwipeRow } from "react-native-gesture-handler";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

export function CompositionEditor({
  place,
  map,
  readOnly,
  busy,
  onSave,
}: {
  place: PlaceRecord;
  map: { countryCode?: string | null; centerLat: number; centerLng: number };
  readOnly?: boolean;
  busy?: boolean;
  onSave?: (composition: { slices: CompositionSlice[]; source: "user" }) => void;
}) {
  const theme = useTheme();
  const context: MapEmojiContext = mapEmojiContext(map);
  const stored = effectiveComposition(place);
  const [placeId, setPlaceId] = useState(place.id);
  const [slices, setSlices] = useState<CompositionSlice[]>(stored?.slices ?? []);
  const [picking, setPicking] = useState(false);

  if (placeId !== place.id) {
    setPlaceId(place.id);
    setSlices(effectiveComposition(place)?.slices ?? []);
    setPicking(false);
  }

  const shown = localizeComposition(slices.length ? { slices, source: "user" } : null, place, context);
  const source = place.composition?.source;
  const sourceLabel = source === "user" ? "Your mix" : source === "ai" ? "Set by assistant" : "Suggested";
  const legend = shown.map((slice) => `${sliceCaption(slice.labelKey, place.name)} ${slice.weight}/8`).join(" · ");

  function save(next: CompositionSlice[]) {
    setSlices(next);
    onSave?.({ slices: next, source: "user" });
  }

  return (
    <View style={[styles.box, { backgroundColor: theme.map }]}>
      <Text style={[styles.label, { color: theme.muted, fontFamily: "PixelifySans_600SemiBold" }]}>
        PIN MIX · {sourceLabel.toUpperCase()}
      </Text>
      <View style={styles.legendRow}>
        {shown.map((slice) => (
          <ViaIcon key={slice.key} name={resolveIconKey(slice.key)} size={16} />
        ))}
        <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14, flex: 1 }}>
          {legend || "One icon"}
        </Text>
      </View>
      {readOnly ? null : (
        <View style={{ gap: 6, marginTop: 8 }}>
          {slices.map((slice) => (
            <View key={slice.key} style={styles.sliceRow}>
              <View style={styles.sliceLabel}>
                <ViaIcon name={resolveIconKey(slice.key)} size={16} />
                <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14 }}>
                  {sliceCaption(slice.key, place.name)} {slice.weight}/8
                </Text>
              </View>
              <View style={styles.sliceActions}>
                <Pressable
                  disabled={busy}
                  onPress={() => save(bumpSlice(slices, slice.key, -1))}
                  style={[styles.stepBtn, { backgroundColor: theme.bg }]}
                >
                  <Text style={{ fontSize: 18, color: theme.text }}>−</Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => save(bumpSlice(slices, slice.key, 1))}
                  style={[styles.stepBtn, { backgroundColor: theme.bg }]}
                >
                  <Text style={{ fontSize: 18, color: theme.text }}>+</Text>
                </Pressable>
              </View>
            </View>
          ))}
          {picking ? (
            <SwipeRow horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pickRow}>
              {PIN_ICONS.filter((icon) => !slices.some((slice) => slice.key === icon.id)).map((icon) => (
                <Pressable
                  key={icon.id}
                  onPress={() => {
                    const next = addSlice(slices, icon.id);
                    setPicking(false);
                    if (next !== slices) save(next);
                  }}
                  style={[styles.pickChip, { backgroundColor: theme.bg }]}
                >
                  <ViaIcon name={resolveIconKey(icon.id)} size={14} />
                  <Text style={{ color: theme.text, fontSize: 12 }}>{icon.label}</Text>
                </Pressable>
              ))}
            </SwipeRow>
          ) : (
            <Pressable
              disabled={busy || slices.length >= 3}
              onPress={() => setPicking(true)}
              style={[styles.addBtn, { borderColor: theme.hairline, opacity: busy || slices.length >= 3 ? 0.5 : 1 }]}
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Add a slice</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

function sliceCaption(key: string, name: string): string {
  if (key === "pub" && /taproom|brewery|brewpub/i.test(name)) return "Taproom";
  if (key === "restaurant") return "Food";
  return iconLabel(key);
}

const styles = StyleSheet.create({
  box: { borderRadius: 2, padding: 12, gap: 4 },
  label: { fontSize: 11, letterSpacing: 0.5 },
  legendRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  sliceRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sliceLabel: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  sliceActions: { flexDirection: "row", gap: 4 },
  stepBtn: { width: 28, height: 28, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  pickRow: { gap: 6, paddingVertical: 4 },
  pickChip: { flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 2, paddingHorizontal: 10, paddingVertical: 6 },
  addBtn: { borderWidth: 2, borderRadius: 2, paddingVertical: 10, alignItems: "center", marginTop: 4 },
});