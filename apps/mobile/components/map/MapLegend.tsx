import { useMemo, useRef, useState } from "react";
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
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { IconTile, ViaIcon } from "@/components/icons/ViaIcon";
import { iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";

import { legendScrollViewportHeight } from "@/lib/map/legend-scroll";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";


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
    .map(([key]) => key);
}

export function MapLegend({
  places,
  lists,
  countryCode,
  filters,
  onChange,
  open,
  onOpenChange,
  maxPanelHeight,
  onCaptureChange,
  style,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  countryCode?: string | null;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Definite cap for the open list, already inside the map chrome. */
  maxPanelHeight: number;
  /** True while a finger is on the key, so the map underneath ignores that touch. */
  onCaptureChange?: (captured: boolean) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const [contentHeight, setContentHeight] = useState(0);
  const theme = useTheme();
  const keys = useMemo(() => legendKeys(places, lists, countryCode ?? null), [places, lists, countryCode]);
  const count = legendFilterCount(filters, keys);
  const scrollMaxHeight = Math.max(48, maxPanelHeight);
  const estimatedContentHeight = keys.length * 48 + (count > 0 ? 44 : 0);
  const scrollHeight = legendScrollViewportHeight(contentHeight || estimatedContentHeight, scrollMaxHeight);

  const draggingRef = useRef(false);

  function captureLegendTouch() {
    onCaptureChange?.(true);
  }

  /** A scroll cancels the row's touch while the finger is still down, so a drag holds on until it ends. */
  function releaseLegendTouch() {
    requestAnimationFrame(() => {
      if (!draggingRef.current) onCaptureChange?.(false);
    });
  }

  function startLegendDrag() {
    draggingRef.current = true;
    captureLegendTouch();
  }

  function endLegendDrag() {
    draggingRef.current = false;
    releaseLegendTouch();
  }

  function toggleOpen() {
    draggingRef.current = false;
    onOpenChange(!open);
  }

  if (keys.length === 0) return null;

  return (
    <View style={[styles.root, style]} pointerEvents="box-none">
      {/* In the layout, not absolute: Android sends scrolls outside the parent's bounds to the map. */}
      {open ? (
        <View
          style={[styles.panel, { backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.text }]}
          pointerEvents="auto"
          collapsable={false}
          onTouchStart={captureLegendTouch}
          onTouchEnd={releaseLegendTouch}
          onTouchCancel={releaseLegendTouch}
        >
          <ScrollView
            testID="map-legend-scroll"
            style={{ height: scrollHeight, maxHeight: scrollMaxHeight }}
            contentContainerStyle={styles.scrollContent}
            nestedScrollEnabled
            scrollEnabled
            showsVerticalScrollIndicator
            persistentScrollbar={Platform.OS === "android"}
            keyboardShouldPersistTaps="handled"
            onTouchStart={captureLegendTouch}
            onTouchEnd={releaseLegendTouch}
            onTouchCancel={releaseLegendTouch}
            onScrollBeginDrag={startLegendDrag}
            onScrollEndDrag={endLegendDrag}
            onContentSizeChange={(_width, height) => {
              const next = Math.ceil(height);
              setContentHeight((current) => (current === next ? current : next));
            }}
          >
            {keys.map((key) => {
              const active = legendFilterActive(filters, key);
              const name = resolveIconKey(key);
              const label = iconLabel(name);
              const tag = legendFilterTag(key);
              return (
                <Pressable
                  key={key}
                  testID={`map-legend-row-${tag}`}
                  onPress={() => onChange(toggleLegendFilter(filters, tag))}
                  collapsable={false}
                  style={[styles.row, { borderColor: theme.text, backgroundColor: active ? theme.accent : theme.surface }]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <IconTile name={name} size={18} />
                  <Text style={[styles.rowLabel, { color: active ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{label}</Text>
                </Pressable>
              );
            })}
            {count > 0 ? (
              <Pressable
                onPress={() => onChange(clearLegendFilters(filters, keys))}
                collapsable={false}
                style={styles.clearRow}
                accessibilityRole="button"
              >
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Clear</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
      <Pressable
        onPress={toggleOpen}
        onTouchStart={captureLegendTouch}
        onTouchEnd={releaseLegendTouch}
        onTouchCancel={releaseLegendTouch}
        collapsable={false}
        style={({ pressed }) => [
          styles.toggle,
          { backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.text },
          count > 0 ? styles.toggleActive : null,
          pixelPress(pressed),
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "flex-start" },
  toggle: {
    width: 44,
    height: 44,
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 6,
  },
  toggleActive: { borderWidth: 2, borderColor: "#E54877" },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 2,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E54877",
  },
  badgeText: { color: "#fff", fontSize: 11, fontFamily: "PixelifySans_600SemiBold" },
  panel: {
    marginBottom: 4,
    minWidth: 168,
    maxWidth: 256,
    borderRadius: 2,
    padding: 6,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 6,
  },
  scrollContent: { flexGrow: 0 },
  row: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
    borderRadius: 2,
    borderWidth: 2,
    marginBottom: 4,
  },
  rowLabel: { fontSize: 14, flexShrink: 1 },
  clearRow: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});