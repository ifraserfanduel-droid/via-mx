import { searchSaved } from "@via-mx/shared/domain/shares";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { useEffect, useState } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";

import { autocompletePlaces } from "@/lib/google/places";
import { StoredIcon } from "@/components/icons/ViaIcon";
import { DictationInput } from "@/components/ui/DictationInput";
import { useTheme } from "@/providers/ThemeProvider";

/** One box for both jobs: places already on this map first, then new ones from Google. */
export function PlaceSearchBox({
  center,
  places,
  lists,
  onSelect,
  onChoose,
  onActive,
  savedOnly = false,
}: {
  center: { lat: number; lng: number };
  places: readonly PlaceRecord[];
  lists: readonly ListRecord[];
  onSelect: (id: string) => void;
  onChoose: (placeId: string) => void;
  /** On while someone is searching, so the page can make room above the keyboard. */
  onActive: (active: boolean) => void;
  /** On for Everywhere, where new places are filed by city instead of added here. */
  savedOnly?: boolean;
}) {
  const label = savedOnly ? "Search your places" : "Search or add a place";
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Awaited<ReturnType<typeof autocompletePlaces>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(false);

  const trimmed = query.trim();
  const saved = trimmed.length < 2 ? [] : searchSaved(places, lists, trimmed);
  const savedIds = new Set(places.map((place) => place.googlePlaceId));
  const visibleHits = trimmed.length < 2 ? [] : hits.filter((hit) => !savedIds.has(hit.placeId));

  function clear() {
    setHits([]);
    setQuery("");
    setError(null);
    setActive(false);
    onActive(false);
    Keyboard.dismiss();
  }

  function open() {
    setActive(true);
    onActive(true);
  }

  useEffect(() => {
    const text = query.trim();
    if (savedOnly || text.length < 2) return;
    let cancel = false;
    const timer = setTimeout(() => {
      void autocompletePlaces({ input: text, lat: center.lat || undefined, lng: center.lng || undefined })
        .then((rows) => {
          if (cancel) return;
          setError(null);
          setHits(rows);
        })
        .catch((err: unknown) => {
          if (cancel) return;
          setError(err instanceof Error ? err.message : "Search failed");
          setHits([]);
        });
    }, 250);
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [query, center.lat, center.lng, savedOnly]);

  return (
    <View style={styles.wrap}>
      <DictationInput
        search
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          if (text.trim().length < 2) {
            setHits([]);
            setError(null);
          }
        }}
        placeholder={label}
        placeholderTextColor={theme.muted}
        accessibilityLabel={label}
        onFocus={open}
        style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "System" }]}
      />
      {active ? (
        <Pressable onPress={clear} accessibilityRole="button" style={styles.cancel}>
          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Cancel search</Text>
        </Pressable>
      ) : null}
      {error ? <Text style={{ color: theme.accent, fontSize: 13, marginTop: 4 }}>{error}</Text> : null}
      {saved.length > 0 ? (
        <View style={[styles.menu, { borderColor: theme.hairline, backgroundColor: theme.bg }]}>
          <Text style={[styles.heading, { color: theme.muted }]}>On this map</Text>
          {saved.map((place) => (
            <Pressable
              key={place.id}
              onPress={() => {
                clear();
                onSelect(place.id);
              }}
              style={[styles.hit, styles.savedHit]}
              accessibilityRole="button"
            >
              <StoredIcon value={lists.find((list) => list.id === place.listId)?.emoji ?? "map"} size={18} />
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14, flex: 1 }}>{place.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {visibleHits.length > 0 ? (
        <View style={[styles.menu, { borderColor: theme.hairline, backgroundColor: theme.bg }]}>
          <Text style={[styles.heading, { color: theme.muted }]}>Add a new place</Text>
          {visibleHits.map((hit) => (
            <Pressable
              key={hit.placeId}
              onPress={() => {
                clear();
                onChoose(hit.placeId);
              }}
              style={styles.hit}
              accessibilityRole="button"
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>{hit.label}</Text>
              {hit.detail ? (
                <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 12 }}>{hit.detail}</Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 12, zIndex: 10 },
  input: {
    height: 48,
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  menu: {
    marginTop: 4,
    borderWidth: 2,
    borderRadius: 2,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
  cancel: { minHeight: 44, justifyContent: "center", alignSelf: "flex-end" },
  heading: { fontFamily: "PixelifySans_600SemiBold", fontSize: 12, paddingHorizontal: 12, paddingTop: 8 },
  savedHit: { flexDirection: "row", alignItems: "center", gap: 8 },
  hit: { paddingHorizontal: 12, paddingVertical: 10, minHeight: 48, justifyContent: "center" },
});