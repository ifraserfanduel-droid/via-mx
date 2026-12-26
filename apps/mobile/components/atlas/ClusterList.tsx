import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { NEW_BLUE, NewTag, PlacePin } from "@/components/atlas/PlacePin";
import { AppModal } from "@/components/ui/AppModal";
import { useTheme } from "@/providers/ThemeProvider";

/** The places under one map group, to pick from. */
export function ClusterList({
  places,
  newIds,
  listById,
  mapContext,
  onPick,
  onClose,
}: {
  places: PlaceRecord[];
  newIds: ReadonlySet<string>;
  listById: ReadonlyMap<string, ListRecord>;
  mapContext: { countryCode: string | null };
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  const newFirst = [...places].sort((a, b) => Number(newIds.has(b.id)) - Number(newIds.has(a.id)));
  return (
    <AppModal visible={places.length > 0} transparent animationType="fade" onClose={onClose}>
      <View style={styles.screen}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close list" />
        <View style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text }]}>
            <Text style={styles.count}>{places.length}</Text> places here
          </Text>
          <ScrollView>
            {newFirst.map((place) => (
              <Pressable key={place.id} onPress={() => onPick(place.id)} style={[styles.row, newIds.has(place.id) ? styles.newRow : null]} accessibilityRole="button">
                <PlacePin place={place} list={listById.get(place.listId)} mapContext={mapContext} visited={place.visited} size={36} />
                <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
                  {place.name}
                </Text>
                {newIds.has(place.id) ? <NewTag /> : null}
                {place.rating != null ? <Text style={[styles.rating, { color: theme.muted }]}>{place.rating.toFixed(1)}</Text> : null}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", paddingHorizontal: 24, backgroundColor: "rgba(0,0,0,0.35)" },
  card: { maxHeight: "65%", borderWidth: 2, borderRadius: 2, padding: 12, gap: 8 },
  title: { fontFamily: "PixelifySans_600SemiBold", fontSize: 16 },
  count: { fontFamily: "System", fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 },
  newRow: { borderWidth: 2, borderRadius: 2, borderColor: NEW_BLUE, backgroundColor: `${NEW_BLUE}33`, paddingHorizontal: 8, marginBottom: 6 },
  name: { flex: 1, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  rating: { fontFamily: "System", fontSize: 13 },
});
