import { useState, type ReactNode } from "react";
import {
  activeFilterCount,
  emptyFilters,
  filterTagView,
  legendFilterActive,
  legendKeys,
  toggleLegendFilter,
  toggleSearch,
  visiblePlaces,
  type FilterContext,
  type MapFilters,
} from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Svg, { Circle, Path } from "react-native-svg";

import { FilterSheet } from "@/components/atlas/FilterSheet";
import { NEW_BLUE } from "@/components/atlas/PlacePin";
import { IconWheel } from "@/components/atlas/IconWheel";
import { IconTile } from "@/components/icons/ViaIcon";
import { pixelPress } from "@/lib/ui/pixel-press";
import { useTheme } from "@/providers/ThemeProvider";

export function FilterBar({
  snapshot,
  filters,
  onChange,
  filterSheetOpen,
  onFilterSheetOpenChange,
  onAskAi,
}: {
  snapshot: AtlasSnapshot & FilterContext;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
  /** When set, filter sheet open state is controlled by the parent (for Android back). */
  filterSheetOpen?: boolean;
  onFilterSheetOpenChange?: (open: boolean) => void;
  /** Offered in place of the searches until there are some. */
  onAskAi: () => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = filterSheetOpen ?? internalOpen;
  const setOpen = onFilterSheetOpenChange ?? setInternalOpen;
  const shown = visiblePlaces(snapshot, filters);
  const count = activeFilterCount(filters);
  const [iconsOpen, setIconsOpen] = useState(false);
  const theme = useTheme();
  const newCount = snapshot.places.filter((place) => snapshot.newIds.has(place.id)).length;
  const otherCount = count - filters.searches.length - (filters.onlyNew ? 1 : 0);
  const icons = iconsOpen ? legendKeys(snapshot.places, snapshot.lists, mapEmojiContext(snapshot.map).countryCode) : [];

  const chosen = filters.tags.length > 0 ? (
    <View style={styles.chosen}>
      {filters.tags.map((tag) => {
        const { icon, label } = filterTagView(tag);
        return (
          <Chip
            key={tag}
            active
            accessibilityLabel={`${label}, remove`}
            onPress={() => onChange({ ...filters, tags: filters.tags.filter((item) => item !== tag) })}
          >
            {(color) => (
              <>
                {icon ? <IconTile name={icon} size={16} /> : null}
                <ChipText color={color}>{`${label} ×`}</ChipText>
              </>
            )}
          </Chip>
        );
      })}
    </View>
  ) : null;

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Chip
          active={otherCount > 0}
          onPress={() => setIconsOpen((value) => !value)}
          expanded={iconsOpen}
          accessibilityLabel={otherCount > 0 ? `Icons and filters, ${otherCount} on` : "Icons and filters"}
        >
          {(color) => (
            <>
              <SlidersIcon color={color} />
              {otherCount > 0 ? <ChipText color={color}>{String(otherCount)}</ChipText> : null}
              <Chevron color={color} up={iconsOpen} />
            </>
          )}
        </Chip>
        {newCount > 0 || filters.onlyNew ? (
          <Chip active={filters.onlyNew} tint={NEW_BLUE} onPress={() => onChange({ ...filters, onlyNew: !filters.onlyNew })}>
            {(color) => <ChipText color={color} total={newCount}>New</ChipText>}
          </Chip>
        ) : null}
        {snapshot.searches.map((search) => (
          <Chip key={search.id} active={filters.searches.includes(search.id)} onPress={() => onChange(toggleSearch(filters, search.id))}>
            {(color) => <ChipText color={color} total={search.placeIds.length}>{search.label}</ChipText>}
          </Chip>
        ))}
        {snapshot.searches.length === 0 ? (
          <Chip active={false} onPress={onAskAi}>{(color) => <ChipText color={color}>Ask AI to find places</ChipText>}</Chip>
        ) : null}
      </ScrollView>
      {iconsOpen ? (
        <View style={styles.icons}>
          {icons.length > 0 ? (
            <>
              <Text style={[styles.iconsTitle, { color: theme.lilac }]}>Icons on this map</Text>
              <IconWheel>
                {icons.map((key) => {
                  const name = resolveIconKey(key);
                  return (
                    <Chip key={key} active={legendFilterActive(filters, key)} onPress={() => onChange(toggleLegendFilter(filters, key))}>
                      {(color) => (
                        <>
                          <IconTile name={name} size={16} />
                          <ChipText color={color}>{iconLabel(name)}</ChipText>
                        </>
                      )}
                    </Chip>
                  );
                })}
              </IconWheel>
            </>
          ) : null}
          {chosen}
          <Pressable onPress={() => setOpen(true)} accessibilityRole="button" hitSlop={8} style={styles.more}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 13 }}>
              More filters: price, visited, lists{snapshot.map.kind === "trip" ? ", days" : ""}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {iconsOpen ? null : chosen}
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

function Chip({
  active,
  tint,
  onPress,
  expanded,
  accessibilityLabel,
  children,
}: {
  active: boolean;
  /** Border and selected colour, when it is not the usual one. */
  tint?: string;
  onPress: () => void;
  expanded?: boolean;
  accessibilityLabel?: string;
  children: (color: string) => ReactNode;
}) {
  const theme = useTheme();
  const color = active ? (tint ? "#fff" : theme.accentInk) : theme.text;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: active, expanded }}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: tint ?? theme.text, backgroundColor: active ? (tint ?? theme.accent) : theme.surface },
        pixelPress(pressed, 1),
      ]}
    >
      {children(color)}
    </Pressable>
  );
}

function ChipText({ color, total, children }: { color: string; total?: number; children: string }) {
  return (
    <Text numberOfLines={1} style={[styles.chipLabel, { color, fontFamily: "PixelifySans_600SemiBold" }]}>
      {children}
      {total === undefined ? null : <Text style={styles.chipCount}> {total}</Text>}
    </Text>
  );
}

function Chevron({ color, up }: { color: string; up: boolean }) {
  return (
    <Svg width={10} height={10} viewBox="0 0 10 10" fill="none">
      <Path d={up ? "M1 7l4-4 4 4" : "M1 3l4 4 4-4"} stroke={color} strokeWidth={2} />
    </Svg>
  );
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
  icons: { paddingBottom: 8, gap: 6 },
  iconsTitle: { paddingHorizontal: 12, fontFamily: "PixelifySans_600SemiBold", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" },
  chosen: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingHorizontal: 12, paddingBottom: 8 },
  more: { alignSelf: "flex-start", marginHorizontal: 12, paddingVertical: 6 },
  chipCount: { fontFamily: "System", fontWeight: "700" },
  summary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 8,
  },
});