import { listLabel } from "@via-mx/shared/domain/filing";
import { type PreferredAi } from "@via-mx/shared/ai/launch";
import { activeFilterCount, visiblePlaces, type MapFilters, type FilterContext } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot, PlaceRecord } from "@via-mx/shared/domain/types";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { placePinView } from "@via-mx/shared/places/pin-view";
import { presentSlices } from "@via-mx/shared/icons/present";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { EmptyFilterAsk } from "@/components/atlas/EmptyFilterAsk";
import { ListEmojiPicker } from "@/components/atlas/PlaceAttributes";
import { NewTag } from "@/components/atlas/PlacePin";
import { MenuIcon } from "@/components/shell/menu-icons";
import { StoredIcon, ViaIcon } from "@/components/icons/ViaIcon";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import { LIST_COLORS } from "@/lib/demo/list-colors";
import { useTheme } from "@/providers/ThemeProvider";

const listOpenMemory = new Map<string, Record<string, boolean>>();

function defaultListOpen(lists: { id: string }[]): Record<string, boolean> {
  if (lists.length === 1) return { [lists[0]!.id]: true };
  return {};
}

function readListOpen(mapId: string, lists: { id: string }[]): Record<string, boolean> {
  const cached = listOpenMemory.get(mapId);
  if (cached) return cached;
  const value = defaultListOpen(lists);
  listOpenMemory.set(mapId, value);
  return value;
}

function writeListOpen(mapId: string, value: Record<string, boolean>) {
  listOpenMemory.set(mapId, value);
}

export function PlacesTab({
  snapshot,
  filters,
  preferredAi,
  busy,
  onSelect,
  canEdit,
  onCreateList,
  onUpdateList,
  onAskAi,
  onShare,
  shared,
  savedNearby,
}: {
  snapshot: AtlasSnapshot & FilterContext;
  filters: MapFilters;
  preferredAi?: PreferredAi | null;
  busy?: boolean;
  onSelect: (id: string) => void;
  canEdit: boolean;
  onCreateList: (input: { name: string; emoji: string; color: string }) => void;
  onUpdateList: (listId: string, patch: { emoji?: string; name?: string; color?: string }) => void;
  onAskAi: (prompt: string, summary: string) => void;
  /** Set for the map's owner: starts a shared version from the places on show. */
  onShare?: (placeIds: string[], listId?: string) => void;
  /** The versions already shared from this map. */
  shared?: ReactNode;
  /** Saved places this trip could use. */
  savedNearby?: ReactNode;
}) {
  const theme = useTheme();
  const Scroll = BottomSheetScrollView;
  const [menuOpen, setMenuOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("tacos");
  const [color, setColor] = useState<string>(LIST_COLORS[0]!.value);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [preference, setPreference] = useState(() => readListOpen(snapshot.map.id, snapshot.lists));
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const shown = visiblePlaces(snapshot, filters);
  const shareable = shown.filter((place) => !place.linked);
  const filtering = activeFilterCount(filters) > 0;
  const filterSig = filtering
    ? `${filters.listId ?? ""}|${filters.visit}|${filters.dayId ?? ""}|${filters.price ?? ""}|${filters.query}|${filters.onlyNew}|${filters.searches.join(",")}|${filters.tags.join(",")}`
    : "";

  useEffect(() => {
    const timer = setTimeout(() => setOverrides({}), 0);
    return () => clearTimeout(timer);
  }, [filterSig]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPreference(readListOpen(snapshot.map.id, snapshot.lists));
    }, 0);
    return () => clearTimeout(timer);
  }, [snapshot.map.id, snapshot.lists]);

  function matchesFor(id: string) {
    return shown.filter((place) => place.listId === id).length;
  }

  function isOpen(id: string, matches: number) {
    if (Object.prototype.hasOwnProperty.call(overrides, id)) return overrides[id]!;
    if (filtering) return matches > 0;
    return Boolean(preference[id]);
  }

  function remember(next: Record<string, boolean>) {
    writeListOpen(snapshot.map.id, next);
    setPreference(next);
  }

  function toggleList(id: string, matches: number) {
    const nextOpen = !isOpen(id, matches);
    setOverrides((current) => ({ ...current, [id]: nextOpen }));
    remember({ ...preference, [id]: nextOpen });
  }

  function setEvery(open: boolean) {
    const next: Record<string, boolean> = {};
    for (const list of snapshot.lists) next[list.id] = open;
    setOverrides(next);
    remember(next);
  }

  const allOpen = snapshot.lists.length > 0 && snapshot.lists.every((list) => isOpen(list.id, matchesFor(list.id)));

  const countryCode = mapEmojiContext(snapshot.map).countryCode;

  return (
    <Scroll style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {shown.length === 0 && activeFilterCount(filters) > 0 ? (
        <EmptyFilterAsk mapName={snapshot.map.title} filters={filters} preferredAi={preferredAi ?? null} onAskAi={onAskAi} />
      ) : null}

      {savedNearby}
      <View style={styles.listsHead}>
        {onShare && shareable.length > 0 ? (
          <Pressable onPress={() => onShare(shareable.map((place) => place.id))} accessibilityRole="button" style={[styles.shareButton, { backgroundColor: theme.accent }]}>
            <MenuIcon name="share" color={theme.accentInk} />
            <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 }}>{shareLabel(filtering, shareable.length)}</Text>
          </Pressable>
        ) : (
            <View />
        )}
        <Pressable
          onPress={() => setMenuOpen((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="List options"
          accessibilityState={{ expanded: menuOpen }}
          style={[styles.menuButton, { borderColor: theme.hairline }]}
        >
          <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}>···</Text>
        </Pressable>
      </View>
      {menuOpen ? (
        <View style={styles.menuRow}>
          {snapshot.lists.length > 0 ? (
            <Pressable
              onPress={() => {
                setEvery(!allOpen);
                setMenuOpen(false);
              }}
              accessibilityRole="button"
              style={[styles.menuItem, { borderColor: theme.hairline }]}
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{allOpen ? "Collapse all" : "Expand all"}</Text>
            </Pressable>
          ) : null}
          {canEdit ? (
            <Pressable
              onPress={() => {
                setCreating((v) => !v);
                setMenuOpen(false);
              }}
              accessibilityRole="button"
              style={[styles.menuItem, { borderColor: theme.hairline }]}
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{creating ? "Cancel new list" : "New list"}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {shared}

      {creating ? (
        <View style={[styles.newList, { backgroundColor: theme.map }]}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="List name"
            placeholderTextColor={theme.muted}
            style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
          />
          <ListEmojiPicker selected={emoji} onSelect={setEmoji} />
          <View style={styles.colorRow}>
            {LIST_COLORS.map((swatch) => (
              <Pressable
                key={swatch.value}
                onPress={() => setColor(swatch.value)}
                style={[styles.colorDot, { backgroundColor: swatch.value, borderColor: color === swatch.value ? theme.text : "transparent" }]}
                accessibilityLabel={swatch.name}
              />
            ))}
          </View>
          <Pressable
            disabled={busy || name.trim().length === 0}
            onPress={() => {
              onCreateList({ name: name.trim(), emoji, color });
              setCreating(false);
              setName("");
            }}
            style={[styles.searchBtn, { backgroundColor: theme.accent, alignSelf: "flex-start", opacity: busy || name.trim().length === 0 ? 0.5 : 1 }]}
          >
            <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Create list</Text>
          </Pressable>
        </View>
      ) : null}

      {busy ? <ActivityIndicator color={theme.accent} style={{ marginVertical: 8 }} /> : null}

      {snapshot.lists.map((list) => {
        const places = shown.filter((place) => place.listId === list.id);
        const total = snapshot.places.filter((place) => place.listId === list.id).length;
        const ownPlaces = places.filter((place) => !place.linked);
        const open = isOpen(list.id, places.length);
        const dimmed = filtering && places.length === 0;
        return (
          <View key={list.id} style={[styles.listSection, dimmed ? { opacity: 0.4 } : null]}>
            <View style={styles.listHeader}>
              <Pressable onPress={() => toggleList(list.id, places.length)} style={styles.listToggle}>
                <View style={[styles.colorBar, { backgroundColor: list.color }]} />
                <StoredIcon value={list.emoji} size={22} />
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", flex: 1 }} numberOfLines={1}>
                  {listLabel(list)}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 13 }}>{filtering ? `${places.length}/${total}` : total}</Text>
                <Text style={{ color: theme.muted, marginLeft: 4 }}>{open ? "▾" : "▸"}</Text>
              </Pressable>
              {canEdit && !list.linked ? (
                <Pressable onPress={() => setEditingListId(editingListId === list.id ? null : list.id)}>
                  <Text style={{ color: theme.accent, fontSize: 12, fontFamily: "PixelifySans_600SemiBold" }}>Icon</Text>
                </Pressable>
              ) : null}
            </View>
            {editingListId === list.id ? (
              <View style={[styles.newList, { backgroundColor: theme.map, marginTop: 8 }]}>
                <ListEmojiPicker
                  selected={list.emoji}
                  onSelect={(next) => onUpdateList(list.id, { emoji: next })}
                />
              </View>
            ) : null}
            {open ? (
              <View style={styles.placeList}>
                {onShare && ownPlaces.length > 0 ? (
                  <Pressable
                    onPress={() => onShare(ownPlaces.map((place) => place.id), list.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Share ${list.name}`}
                    style={styles.headAction}
                  >
                    <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 13 }}>Share this list</Text>
                  </Pressable>
                ) : null}
                {places.map((place) => (
                  <ListPlaceRow key={place.id} place={place} isNew={snapshot.newIds.has(place.id)} list={list} countryCode={countryCode ?? null} onPress={() => onSelect(place.id)} />
                ))}
                {places.length === 0 ? (
                  <Text style={{ color: theme.muted, fontSize: 12, paddingVertical: 4 }}>
                    {filtering ? "No matches" : "No places yet"}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </Scroll>
  );
}

function shareLabel(filtering: boolean, count: number): string {
  if (!filtering) return "Share full map";
  return count === 1 ? "Share this place" : `Share these ${count} places`;
}

function ListPlaceRow({
  place,
  isNew,
  list,
  countryCode,
  onPress,
}: {
  place: PlaceRecord;
  isNew: boolean;
  list: { emoji: string; color: string; id: string; name: string };
  countryCode: string | null;
  onPress: () => void;
}) {
  const theme = useTheme();
  const view = placePinView(place, list, { countryCode });
  const slices = presentSlices(view.slices).slice(0, 2);

  return (
    <Pressable onPress={onPress} style={styles.placeRow}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        {slices.map((slice) => (
          <ViaIcon key={slice.key} name={resolveIconKey(slice.key)} size={16} />
        ))}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>{place.name}</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>
          {place.visited ? "Visited" : "Not yet"}
          {place.isFavorite ? " · Favorite" : ""}
        </Text>
      </View>
      {isNew ? <NewTag /> : null}
      {place.rating != null ? <Text style={{ color: theme.text, fontSize: 13 }}>{place.rating.toFixed(1)}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40, gap: 10 },
  input: { flex: 1, borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  searchBtn: { borderRadius: 2, paddingHorizontal: 14, paddingVertical: 10 },
  listsHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  shareButton: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 2, paddingHorizontal: 14 },
  headAction: { minHeight: 44, justifyContent: "center" },
  menuButton: { minWidth: 44, minHeight: 44, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  menuRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  menuItem: { minHeight: 44, borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, justifyContent: "center" },
  newList: { borderRadius: 2, padding: 12, gap: 10 },
  colorRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  colorDot: { width: 32, height: 32, borderRadius: 2, borderWidth: 2 },
  listSection: { marginTop: 8 },
  listHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  listToggle: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8 },
  colorBar: { width: 6, height: 28, borderRadius: 2 },
  placeList: { marginTop: 4, paddingLeft: 14 },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8, paddingHorizontal: 4 },
});