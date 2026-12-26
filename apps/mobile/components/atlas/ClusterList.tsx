import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { PlacePin } from "@/components/atlas/PlacePin";
import { AppModal } from "@/components/ui/AppModal";
import { useTheme } from "@/providers/ThemeProvider";

/** The places under one map group, to pick from. */
export function ClusterList({
  places,
  listById,
  mapContext,
  onPick,
  onClose,
}: {
  places: PlaceRecord[];
  listById: ReadonlyMap<string, ListRecord>;
  mapContext: { countryCode: string | null };
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const theme = useTheme();
  return (
    <AppModal visible={places.length > 0} transparent animationType="fade" onClose={onClose}>
      <View style={styles.screen}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close list" />
        <View style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text }]}>
            <Text style={styles.count}>{places.length}</Text> places here
          </Text>
          <ScrollView>
            {places.map((place) => (
              <Pressable key={place.id} onPress={() => onPick(place.id)} style={styles.row} accessibilityRole="button">
                <PlacePin place={place} list={listById.get(place.listId)} mapContext={mapContext} visited={place.visited} size={36} />
                <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
                  {place.name}
                </Text>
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
  name: { flex: 1, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  rating: { fontFamily: "PixelifySans_400Regular", fontSize: 13 },
});
