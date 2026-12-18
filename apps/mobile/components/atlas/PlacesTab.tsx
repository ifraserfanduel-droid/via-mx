import { visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot, PlaceRecord } from "@via-mx/shared/domain/types";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export function PlacesTab({
  snapshot,
  filters,
  selectedId,
  onSelect,
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const theme = useTheme();
  const places = visiblePlaces(snapshot, filters);

  return (
    <FlatList
      data={places}
      keyExtractor={(item) => item.id}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <Text style={[styles.empty, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>No places match these filters.</Text>
      }
      renderItem={({ item }) => (
        <PlaceRow place={item} listName={snapshot.lists.find((list) => list.id === item.listId)?.name ?? "List"} selected={item.id === selectedId} onPress={() => onSelect(item.id)} />
      )}
    />
  );
}

function PlaceRow({
  place,
  listName,
  selected,
  onPress,
}: {
  place: PlaceRecord;
  listName: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { borderColor: selected ? theme.rose : theme.hairline, backgroundColor: theme.bg }]}
    >
      <Text style={[styles.name, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>{place.name}</Text>
      <Text style={[styles.meta, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
        {listName}
        {place.visited ? " · Visited" : ""}
        {place.tags.length > 0 ? ` · ${place.tags.slice(0, 2).join(", ")}` : ""}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, gap: 10 },
  row: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 12,
  },
  name: { fontSize: 16 },
  meta: { fontSize: 13, marginTop: 4 },
  empty: { textAlign: "center", padding: 24, fontSize: 15 },
});