import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";

import { lookupPlace, searchPlaces } from "@/lib/google/places";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export function AddPlaceSheet({
  visible,
  snapshot,
  busy,
  onClose,
  onAdd,
  onPasteLink,
}: {
  visible: boolean;
  snapshot: AtlasSnapshot;
  busy?: boolean;
  onClose: () => void;
  onPasteLink?: () => void;
  onAdd: (input: {
    listId: string;
    googlePlaceId: string;
    name: string;
    lat: number;
    lng: number;
    address: string | null;
    notes?: string;
  }) => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchPlaces>>>([]);
  const [searching, setSearching] = useState(false);
  const [listId, setListId] = useState(snapshot.lists[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(async () => {
    const text = query.trim();
    if (text.length < 2) return;
    setSearching(true);
    setError(null);
    try {
      const rows = await searchPlaces({
        query: text,
        lat: snapshot.map.centerLat,
        lng: snapshot.map.centerLng,
      });
      setResults(rows);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Search failed.");
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, [query, snapshot.map.centerLat, snapshot.map.centerLng]);

  async function pick(googlePlaceId: string) {
    if (!listId) {
      setError("Create a list first.");
      return;
    }
    setSearching(true);
    try {
      const place = await lookupPlace(googlePlaceId);
      if (!place) throw new Error("Could not load place details.");
      onAdd({
        listId,
        googlePlaceId: place.googlePlaceId,
        name: place.name,
        lat: place.lat,
        lng: place.lng,
        address: place.address,
      });
      setQuery("");
      setResults([]);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add place.");
    } finally {
      setSearching(false);
    }
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <View style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={styles.header}>
          <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
          <Text style={[styles.title, { fontFamily: "Silkscreen_700Bold", color: theme.text }]}>Add place</Text>
          <View style={{ width: 40 }} />
        </View>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search restaurants, bars, sights…"
          placeholderTextColor={theme.muted}
          style={[styles.input, { color: theme.text, borderColor: theme.hairline }]}
          onSubmitEditing={() => void runSearch()}
          returnKeyType="search"
        />
        <Pressable onPress={() => void runSearch()} style={[styles.searchBtn, { backgroundColor: theme.accent }]}>
          <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Search</Text>
        </Pressable>
        {onPasteLink ? (
          <Pressable onPress={onPasteLink} style={{ marginTop: 10, alignItems: "center" }}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.accent }}>
              Paste a link
            </Text>
          </Pressable>
        ) : null}
        <Text style={[styles.label, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>List</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listRow}>
          {snapshot.lists.map((list) => (
            <Pressable
              key={list.id}
              onPress={() => setListId(list.id)}
              style={[
                styles.listChip,
                { borderColor: listId === list.id ? theme.accent : theme.hairline, backgroundColor: listId === list.id ? `${theme.accent}22` : theme.bg },
              ]}
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular" }}>{list.name}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {error ? <Text style={{ color: theme.accent, marginTop: 8 }}>{error}</Text> : null}
        {searching ? <ActivityIndicator style={{ marginTop: 16 }} color={theme.accent} /> : null}
        <ScrollView style={{ marginTop: 12 }}>
          {results.map((place) => (
            <Pressable
              key={place.googlePlaceId}
              disabled={busy}
              onPress={() => void pick(place.googlePlaceId)}
              style={[styles.result, { borderBottomColor: theme.hairline }]}
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{place.name}</Text>
              <Text style={{ color: theme.muted, fontSize: 13 }}>{place.address}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: 16 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  title: { fontSize: 18 },
  input: { borderWidth: 2, borderRadius: 2, padding: 12, fontFamily: "PixelifySans_400Regular", fontSize: 16 },
  searchBtn: { marginTop: 8, borderRadius: 2, paddingVertical: 10, alignItems: "center" },
  label: { marginTop: 16, fontSize: 12, textTransform: "uppercase" },
  listRow: { gap: 8, paddingVertical: 8 },
  listChip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 6 },
  result: { paddingVertical: 12, borderBottomWidth: 1 },
});