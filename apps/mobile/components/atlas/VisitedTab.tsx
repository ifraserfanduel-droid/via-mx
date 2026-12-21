import type { AtlasSnapshot, OwnerStats } from "@via-mx/shared/domain/types";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export function VisitedTab({
  snapshot,
  stats,
  onSelect,
}: {
  snapshot: AtlasSnapshot;
  stats: OwnerStats;
  onSelect: (id: string) => void;
}) {
  const theme = useTheme();
  const visited = snapshot.places.filter((place) => place.visited);
  const progress = snapshot.places.length === 0 ? 0 : Math.round((visited.length / snapshot.places.length) * 100);

  return (
    <View style={styles.wrap}>
      <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Where you have been</Text>
      <View style={styles.stats}>
        <Stat label="Visited" value={String(stats.visited)} />
        <Stat label="Favorites" value={String(stats.favorites)} />
        <Stat label="Maps" value={String(stats.maps)} />
        <Stat label="Cities" value={String(stats.cities)} />
      </View>
      <View style={styles.progress}>
        <View style={styles.progressRow}>
          <Text style={[styles.progressLabel, { color: theme.text, fontFamily: "PixelifySans_400Regular" }]}>This map</Text>
          <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular" }}>
            {visited.length} of {snapshot.places.length}
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: theme.hairline }]}>
          <View style={[styles.fill, { width: `${progress}%`, backgroundColor: theme.accent }]} />
        </View>
      </View>
      <FlatList
        data={visited}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>Nothing marked visited on this map yet.</Text>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => onSelect(item.id)} style={[styles.row, { borderColor: theme.hairline }]}>
            <Text style={[styles.name, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{item.name}</Text>
            <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 13 }}>
              {item.visitedOn ?? "Date not set"}
              {item.isFavorite ? " · Favorite" : ""}
            </Text>
          </Pressable>
        )}
      />
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { borderColor: theme.hairline, backgroundColor: theme.bg }]}>
      <Text style={[styles.statLabel, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>{label}</Text>
      <Text style={[styles.statValue, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  title: { fontSize: 20, paddingHorizontal: 16, paddingTop: 12, marginBottom: 4 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16, paddingTop: 4 },
  stat: { width: "48%", borderWidth: 2, borderRadius: 2, padding: 12 },
  statLabel: { fontSize: 11, textTransform: "uppercase", letterSpacing: 0.8 },
  statValue: { fontSize: 24, marginTop: 4 },
  progress: { paddingHorizontal: 16, paddingVertical: 12, gap: 6 },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  progressLabel: { fontSize: 14 },
  track: { height: 6, borderRadius: 2, overflow: "hidden" },
  fill: { height: "100%" },
  list: { paddingHorizontal: 16, paddingBottom: 24, gap: 8 },
  row: { borderWidth: 2, borderRadius: 2, padding: 12, gap: 4 },
  name: { fontSize: 16 },
  empty: { textAlign: "center", padding: 24, fontSize: 15 },
});