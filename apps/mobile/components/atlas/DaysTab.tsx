import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export function DaysTab({
  snapshot,
  selectedPlaceId,
  busy,
  onSelectPlace,
  onAddDay,
  onAddStop,
}: {
  snapshot: AtlasSnapshot;
  selectedPlaceId: string | null;
  busy?: boolean;
  onSelectPlace: (id: string) => void;
  onAddDay: () => void;
  onAddStop: (dayId: string, placeId: string) => void;
}) {
  const theme = useTheme();
  const [dayId, setDayId] = useState(snapshot.days[0]?.id ?? "");
  const active = snapshot.days.find((day) => day.id === dayId) ?? snapshot.days[0];
  const stops = active
    ? snapshot.stops.filter((stop) => stop.dayId === active.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  if (snapshot.days.length === 0) {
    return (
      <View style={styles.emptyWrap}>
        <Text style={[styles.empty, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>No days on this map yet.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Pressable disabled={busy} onPress={onAddDay} style={styles.addDay}>
        <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.rose }}>
          Add day
        </Text>
      </Pressable>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
        {snapshot.days.map((day) => {
          const selected = day.id === active?.id;
          return (
            <Pressable key={day.id} onPress={() => setDayId(day.id)} style={[styles.dayChip, { borderColor: selected ? theme.rose : theme.hairline }]}>
              <Text style={{ color: selected ? theme.rose : theme.text, fontFamily: "SourceSans3_600SemiBold" }}>Day {day.dayNumber}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      {active ? (
        <>
          <Text style={[styles.sub, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
            {active.date ?? "No date"}
            {active.title ? ` · ${active.title}` : ""}
          </Text>
          <View style={styles.stopList}>
            {stops.map((stop, index) => {
              const place = snapshot.places.find((item) => item.id === stop.placeId);
              if (!place) return null;
              return (
                <Pressable key={stop.id} onPress={() => onSelectPlace(place.id)} style={[styles.stop, { borderColor: theme.hairline }]}>
                  <Text style={[styles.stopIndex, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>{index + 1}</Text>
                  <View style={styles.stopBody}>
                    <Text style={[styles.stopName, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>{place.name}</Text>
                    {stop.timeLabel ? (
                      <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>{stop.timeLabel}</Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
            {stops.length === 0 ? (
              <Text style={[styles.empty, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>No stops on this day.</Text>
            ) : null}
            {selectedPlaceId && active ? (
              <Pressable disabled={busy} onPress={() => onAddStop(active.id, selectedPlaceId)} style={styles.addDay}>
                <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.rose }}>
                  Add selected place to this day
                </Text>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12 },
  addDay: { alignSelf: "flex-start", paddingVertical: 4 },
  dayRow: { gap: 8, paddingBottom: 4 },
  dayChip: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  sub: { fontSize: 14 },
  stopList: { gap: 8 },
  stop: {
    flexDirection: "row",
    gap: 12,
    borderWidth: 1,
    borderRadius: 4,
    padding: 12,
  },
  stopIndex: { fontSize: 14, width: 20 },
  stopBody: { flex: 1, gap: 2 },
  stopName: { fontSize: 16 },
  emptyWrap: { padding: 24 },
  empty: { fontSize: 15, textAlign: "center" },
});