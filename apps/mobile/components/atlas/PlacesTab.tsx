import { visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { AtlasSnapshot, PlaceRecord } from "@via-mx/shared/domain/types";
import type { ComponentType } from "react";
import { FlatList, Pressable, StyleSheet, Text, View, type FlatListProps } from "react-native";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { useTheme } from "@/providers/ThemeProvider";

export function PlacesTab({
  snapshot,
  filters,
  selectedId,
  onSelect,
  onToggleVisited,
  onToggleFavorite,
  busy,
  ScrollComponent,
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleVisited: (placeId: string, visited: boolean) => void;
  onToggleFavorite?: (placeId: string, isFavorite: boolean) => void;
  busy?: boolean;
  ScrollComponent?: ComponentType<FlatListProps<PlaceRecord>>;
}) {
  const theme = useTheme();
  const places = visiblePlaces(snapshot, filters);
  const List = ScrollComponent ?? FlatList;

  return (
    <List
      data={places}
      keyExtractor={(item) => item.id}
      style={styles.flex}
      contentContainerStyle={styles.list}
      ListEmptyComponent={
        <Text style={[styles.empty, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>No places match these filters.</Text>
      }
      renderItem={({ item }) => {
        const list = snapshot.lists.find((entry) => entry.id === item.listId);
        return (
          <PlaceRow
            place={item}
            listName={list?.name ?? "List"}
            listEmoji={list?.emoji ?? item.icon}
            selected={item.id === selectedId}
            disabled={busy}
            onPress={() => onSelect(item.id)}
            onToggleVisited={() => onToggleVisited(item.id, !item.visited)}
            onToggleFavorite={onToggleFavorite ? () => onToggleFavorite(item.id, !item.isFavorite) : undefined}
          />
        );
      }}
    />
  );
}

function PlaceRow({
  place,
  listName,
  listEmoji,
  selected,
  disabled,
  onPress,
  onToggleVisited,
  onToggleFavorite,
}: {
  place: PlaceRecord;
  listName: string;
  listEmoji: string | null;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
  onToggleVisited: () => void;
  onToggleFavorite?: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderColor: selected ? theme.brand : theme.hairline, backgroundColor: theme.bg }]}>
      <Pressable disabled={disabled} onPress={onPress} style={styles.rowMain}>
        <StoredIcon value={place.icon ?? listEmoji} size={22} />
        <View style={styles.rowText}>
          <Text style={[styles.name, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>{place.name}</Text>
          <Text style={[styles.meta, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
            {listName}
            {place.visited ? " · Visited" : ""}
            {place.isFavorite ? " · Favorite" : ""}
            {place.tags.length > 0 ? ` · ${place.tags.slice(0, 2).join(", ")}` : ""}
          </Text>
        </View>
      </Pressable>
      <View style={styles.actions}>
        <Pressable disabled={disabled} onPress={onToggleVisited} style={styles.action}>
          <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", fontSize: 14, borderBottomWidth: 2, borderBottomColor: theme.brand }}>
            {place.visited ? "Unmark visited" : "Mark visited"}
          </Text>
        </Pressable>
        {onToggleFavorite ? (
          <Pressable disabled={disabled} onPress={onToggleFavorite} style={styles.action}>
            <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", fontSize: 14, borderBottomWidth: 2, borderBottomColor: theme.brand }}>
              {place.isFavorite ? "Unfavorite" : "Favorite"}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: 16, gap: 10 },
  row: {
    borderWidth: 1,
    borderRadius: 4,
    padding: 12,
  },
  rowMain: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  rowText: { flex: 1, minWidth: 0 },
  name: { fontSize: 16 },
  meta: { fontSize: 13, marginTop: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 8 },
  action: { alignSelf: "flex-start" },
  empty: { textAlign: "center", padding: 24, fontSize: 15 },
});
