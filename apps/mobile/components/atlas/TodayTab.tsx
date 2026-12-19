import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { googlePlaceUrl } from "@via-mx/shared/domain/text";
import { useTheme } from "@/providers/ThemeProvider";

/** Simplified Today tab: shows today's day plan stops (by trip start date). */
export function TodayTab({
  snapshot,
  onSelectPlace,
}: {
  snapshot: AtlasSnapshot;
  onSelectPlace: (placeId: string) => void;
}) {
  const theme = useTheme();
  const today = new Date().toISOString().slice(0, 10);
  const day =
    snapshot.days.find((d) => d.date === today) ??
    snapshot.days.find((d) => !d.date && d.dayNumber === 1) ??
    snapshot.days[0];
  const stops = day
    ? snapshot.stops
        .filter((stop) => stop.dayId === day.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : [];
  const placeById = new Map(snapshot.places.map((place) => [place.id, place]));

  if (!day) {
    return (
      <View style={styles.empty}>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", textAlign: "center" }}>
          Add trip days in Plan to see today&apos;s route.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.wrap}>
      <Text style={[styles.heading, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>{day.title || `Day ${day.dayNumber}`}</Text>
      {stops.length === 0 ? (
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>No stops scheduled for this day yet.</Text>
      ) : (
        stops.map((stop, index) => {
          const place = placeById.get(stop.placeId);
          if (!place) return null;
          const directions = googlePlaceUrl(place);
          return (
            <View key={stop.id} style={[styles.stop, { borderColor: theme.hairline }]}>
              <Text style={{ color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }}>Stop {index + 1}</Text>
              <Pressable onPress={() => onSelectPlace(place.id)}>
                <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 16 }}>{place.name}</Text>
              </Pressable>
              {stop.timeLabel || stop.plannedStart ? (
                <Text style={{ color: theme.muted, fontSize: 13 }}>{stop.timeLabel ?? stop.plannedStart}</Text>
              ) : null}
              <Pressable onPress={() => void Linking.openURL(directions)} style={{ marginTop: 8 }}>
                <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.brand }}>
                  Directions
                </Text>
              </Pressable>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12 },
  empty: { padding: 24 },
  heading: { fontSize: 20 },
  stop: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
});