import { type PreferredAi } from "@via-mx/shared/ai/launch";
import { activeFilterCount, visiblePlaces, type MapFilters, type FilterContext } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot, PlaceRecord, PlaceSearchResult } from "@via-mx/shared/domain/types";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { placePinView } from "@via-mx/shared/places/pin-view";
import { toPriceLevel } from "@via-mx/shared/places/taxonomy";
import { presentSlices } from "@via-mx/shared/icons/present";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ScrollView as SwipeRow } from "react-native-gesture-handler";

import { EmptyFilterAsk } from "@/components/atlas/EmptyFilterAsk";
import { HeardFrom, emptyHeard, heardSource } from "@/components/atlas/HeardFrom";
import { ListEmojiPicker, PinIconPicker, PricePicker, TagPicker } from "@/components/atlas/PlaceAttributes";
import { NewTag } from "@/components/atlas/PlacePin";
import { StoredIcon, ViaIcon } from "@/components/icons/ViaIcon";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import { LIST_COLORS } from "@/lib/demo/list-colors";
import { searchPlaces } from "@/lib/google/places";
import { DictationInput } from "@/components/ui/DictationInput";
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

export type AddFromSearchInput = {
  listId: string;
  googlePlaceId: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  rating?: number | null;
  userRatingsTotal?: number | null;
  priceLevel?: number | null;
  icon?: string | null;
  tags?: string[];
};

export function PlacesTab({
  snapshot,
  filters,
  preferredAi,
  busy,
  onSelect,
  onCreateList,
  onUpdateList,
  onAskAi,
  onAddFromSearch,
}: {
  snapshot: AtlasSnapshot & FilterContext;
  filters: MapFilters;
  preferredAi?: PreferredAi | null;
  busy?: boolean;
  onSelect: (id: string) => void;
  onCreateList: (input: { name: string; emoji: string; color: string }) => void;
  onUpdateList: (listId: string, patch: { emoji?: string; name?: string; color?: string }) => void;
  onAskAi: (prompt: string, summary: string) => void;
  onAddFromSearch: (input: AddFromSearchInput) => void;
}) {
  const theme = useTheme();
  const Scroll = BottomSheetScrollView;
  const [query, setQuery] = useState("");
  const [listQuery, setListQuery] = useState("");
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [listId, setListId] = useState(filters.listId ?? snapshot.lists[0]?.id ?? "");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("tacos");
  const [color, setColor] = useState<string>(LIST_COLORS[0]!.value);
  const [draftIcon, setDraftIcon] = useState<string | null>(null);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftPrice, setDraftPrice] = useState<number | null>(null);
  const [heard, setHeard] = useState(emptyHeard);
  const [nudge, setNudge] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [preference, setPreference] = useState(() => readListOpen(snapshot.map.id, snapshot.lists));
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});

  const shown = visiblePlaces(snapshot, filters);
  const needle = listQuery.trim().toLowerCase();
  const listed = needle ? shown.filter((place) => place.name.toLowerCase().includes(needle)) : shown;
  const filtering = activeFilterCount(filters) > 0 || needle.length > 0;
  const filterSig = filtering
    ? `${filters.listId ?? ""}|${filters.visit}|${filters.dayId ?? ""}|${filters.price ?? ""}|${filters.query}|${filters.onlyNew}|${filters.searches.join(",")}|${filters.tags.join(",")}|${needle}`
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
    return listed.filter((place) => place.listId === id).length;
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

  async function runSearch() {
    const text = query.trim();
    if (!text) return;
    setSearching(true);
    setSearchError(null);
    try {
      const rows = await searchPlaces({
        query: text,
        lat: snapshot.map.centerLat || undefined,
        lng: snapshot.map.centerLng || undefined,
        maxResults: 6,
      });
      setResults(rows);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Search failed.");
      setResults([]);
    } finally {
      setSearching(false);
    }
  }

  const countryCode = mapEmojiContext(snapshot.map).countryCode;

  return (
    <Scroll style={styles.flex} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.searchRow}>
        <View style={styles.flex}>
          <DictationInput
            search
            value={query}
            onChangeText={setQuery}
            placeholder="Search places to add"
            placeholderTextColor={theme.muted}
            onSubmitEditing={() => void runSearch()}
            returnKeyType="search"
            style={[styles.input, { borderColor: theme.hairline, color: theme.text, fontFamily: "System" }]}
          />
        </View>
        <Pressable
          onPress={() => void runSearch()}
          disabled={busy || searching || query.trim().length === 0}
          style={[styles.searchBtn, { backgroundColor: theme.accent, opacity: busy || searching || query.trim().length === 0 ? 0.5 : 1 }]}
        >
          <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>{searching ? "…" : "Search"}</Text>
        </Pressable>
      </View>
      {searchError ? <Text style={{ color: theme.accent, fontSize: 13 }}>{searchError}</Text> : null}
      {results.length > 0 ? (
        <View style={[styles.panel, { borderColor: theme.hairline }]}>
          <Text style={[styles.label, { color: theme.muted }]}>Add to</Text>
          <SwipeRow horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listRow}>
            {snapshot.lists.map((list) => (
              <Pressable
                key={list.id}
                onPress={() => setListId(list.id)}
                style={[styles.listChip, { borderColor: listId === list.id ? theme.accent : theme.hairline }]}
              >
                <StoredIcon value={list.emoji} size={16} />
                <Text style={{ color: theme.text, marginLeft: 4 }}>{list.name}</Text>
              </Pressable>
            ))}
          </SwipeRow>
          <Pressable onPress={() => setExtrasOpen((v) => !v)} style={{ marginVertical: 8 }}>
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Pin, tags, and price</Text>
          </Pressable>
          {extrasOpen ? (
            <View style={{ gap: 10, marginBottom: 8 }}>
              <PinIconPicker selectedId={draftIcon} onSelect={setDraftIcon} />
              <TagPicker tags={draftTags} onChange={setDraftTags} />
              <PricePicker value={draftPrice} onChange={setDraftPrice} />
            </View>
          ) : null}
          <HeardFrom value={heard} onChange={setHeard} nudge={nudge} />
          {results.map((place) => (
            <View key={place.googlePlaceId} style={styles.resultRow}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{place.name}</Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>
                  {place.rating != null ? place.rating.toFixed(1) : "No rating"}
                  {place.address ? ` · ${place.address}` : ""}
                </Text>
              </View>
              <Pressable
                disabled={busy || !listId}
                onPress={() => {
                  const source = heardSource(heard);
                  if (!source && !nudge) {
                    setNudge(true);
                    return;
                  }
                  onAddFromSearch({
                    listId,
                    googlePlaceId: place.googlePlaceId,
                    name: place.name,
                    address: place.address,
                    lat: place.lat,
                    lng: place.lng,
                    rating: place.rating,
                    userRatingsTotal: place.userRatingsTotal,
                    priceLevel: draftPrice ?? toPriceLevel(place.priceLevel),
                    icon: draftIcon,
                    tags: draftTags.length > 0 ? draftTags : place.types,
                  });
                }}
                style={[styles.addBtn, { borderColor: theme.hairline }]}
              >
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Add</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {shown.length === 0 && activeFilterCount(filters) > 0 ? (
        <EmptyFilterAsk mapName={snapshot.map.title} filters={filters} preferredAi={preferredAi ?? null} onAskAi={onAskAi} />
      ) : null}

      <TextInput
        value={listQuery}
        onChangeText={setListQuery}
        placeholder="Filter saved places"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text, fontFamily: "System", marginTop: 4 }]}
      />

      <View style={styles.listsHead}>
        <Text style={[styles.listsTitle, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Lists</Text>
        <View style={styles.listsActions}>
          {snapshot.lists.length > 0 ? (
            <Pressable onPress={() => setEvery(!allOpen)}>
              <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 12 }}>
                {allOpen ? "Collapse all" : "Expand all"}
              </Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => setCreating((v) => !v)}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>{creating ? "Close" : "New list"}</Text>
          </Pressable>
        </View>
      </View>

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
        const places = listed.filter((place) => place.listId === list.id);
        const total = snapshot.places.filter((place) => place.listId === list.id).length;
        const open = isOpen(list.id, places.length);
        const dimmed = filtering && places.length === 0;
        return (
          <View key={list.id} style={[styles.listSection, dimmed ? { opacity: 0.4 } : null]}>
            <View style={styles.listHeader}>
              <Pressable onPress={() => toggleList(list.id, places.length)} style={styles.listToggle}>
                <View style={[styles.colorBar, { backgroundColor: list.color }]} />
                <StoredIcon value={list.emoji} size={22} />
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", flex: 1 }} numberOfLines={1}>
                  {list.name}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 13 }}>{filtering ? `${places.length}/${total}` : total}</Text>
                <Text style={{ color: theme.muted, marginLeft: 4 }}>{open ? "▾" : "▸"}</Text>
              </Pressable>
              <Pressable onPress={() => setEditingListId(editingListId === list.id ? null : list.id)}>
                <Text style={{ color: theme.accent, fontSize: 12, fontFamily: "PixelifySans_600SemiBold" }}>Icon</Text>
              </Pressable>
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
  searchRow: { flexDirection: "row", gap: 8, alignItems: "center" },
  input: { flex: 1, borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  searchBtn: { borderRadius: 2, paddingHorizontal: 14, paddingVertical: 10 },
  panel: { borderWidth: 2, borderRadius: 2, padding: 12, gap: 6 },
  label: { fontSize: 11, textTransform: "uppercase", fontFamily: "PixelifySans_600SemiBold" },
  listRow: { gap: 8, paddingVertical: 4 },
  listChip: { flexDirection: "row", alignItems: "center", borderWidth: 2, borderRadius: 2, paddingHorizontal: 10, paddingVertical: 6 },
  resultRow: { flexDirection: "row", gap: 8, alignItems: "flex-start", marginTop: 8 },
  addBtn: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  listsHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  listsTitle: { fontSize: 20 },
  listsActions: { flexDirection: "row", gap: 16, alignItems: "center" },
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