import { useMemo, useRef, useState } from "react";
import {
  clearLegendFilters,
  legendFilterActive,
  legendFilterCount,
  legendFilterTag,
  legendKeys,
  toggleLegendFilter,
  toggleSearch,
  type MapFilters,
} from "@via-mx/shared/domain/filters";
import type { SearchGroup } from "@via-mx/shared/domain/searches";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { IconTile, ViaIcon } from "@/components/icons/ViaIcon";
import { iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";

import { legendScrollViewportHeight } from "@/lib/map/legend-scroll";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";


export function MapLegend({
  places,
  lists,
  countryCode,
  searches,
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
  /** What the traveler has asked an assistant for, shown before the icons. */
  searches: readonly SearchGroup[];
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
  const iconCount = legendFilterCount(filters, keys);
  const count = iconCount + filters.searches.length;
  const [iconsExpanded, setIconsExpanded] = useState(false);
  const hasSearches = searches.length > 0;
  const showIcons = !hasSearches || iconsExpanded;
  const scrollMaxHeight = Math.max(48, maxPanelHeight);
  const rows = (hasSearches ? searches.length + 1 : 0) + (showIcons ? keys.length : 0);
  const estimatedContentHeight = rows * 48 + (hasSearches ? 28 : 0) + (count > 0 ? 44 : 0);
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
          style={[styles.panel, hasSearches && styles.searchPanel, { backgroundColor: theme.surface, borderWidth: 2, borderColor: theme.text }]}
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
            {hasSearches ? (
              <>
                <Text style={[styles.heading, { color: theme.text }]}>Your searches</Text>
                {searches.map((search) => {
                  const active = filters.searches.includes(search.id);
                  const color = active ? theme.accentInk : theme.text;
                  return (
                    <Pressable
                      key={search.id}
                      onPress={() => onChange(toggleSearch(filters, search.id))}
                      collapsable={false}
                      style={[styles.row, { borderColor: theme.text, backgroundColor: active ? theme.accent : theme.surface }]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.rowLabel, styles.searchLabel, { color }]}>{search.label}</Text>
                      <Text style={[styles.searchCount, { color }]}>{search.placeIds.length}</Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setIconsExpanded((value) => !value)}
                  collapsable={false}
                  style={styles.iconsToggle}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: iconsExpanded }}
                >
                  <Text style={[styles.rowLabel, styles.searchLabel, { color: theme.text }]}>
                    Icons{iconCount > 0 ? ` · ${iconCount}` : ""}
                  </Text>
                  <Text style={{ color: theme.text, fontSize: 14 }}>{iconsExpanded ? "▲" : "▼"}</Text>
                </Pressable>
              </>
            ) : null}
            {(showIcons ? keys : []).map((key) => {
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
                onPress={() => onChange({ ...clearLegendFilters(filters, keys), searches: [] })}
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
  // A set width: names that stretch inside a box sized by its contents leave the height wrong.
  searchPanel: { width: 236 },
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
  heading: { fontFamily: "PixelifySans_600SemiBold", fontSize: 12, paddingHorizontal: 4, paddingBottom: 6 },
  searchLabel: { flex: 1, fontFamily: "PixelifySans_600SemiBold" },
  searchCount: { fontFamily: "System", fontSize: 14, fontWeight: "700" },
  iconsToggle: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10 },
  rowLabel: { fontSize: 14, flexShrink: 1 },
  clearRow: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});