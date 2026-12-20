import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { choosePlanDay, tripTodayIso } from "@via-mx/shared/plan/dates";

function labelDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
import { googlePlaceDirectionsUrl, defaultTravelMode, type TravelMode } from "@via-mx/shared/maps/route";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { useTheme } from "@/providers/ThemeProvider";

export function TodayTab({
  snapshot,
  onSelectPlace,
}: {
  snapshot: AtlasSnapshot;
  onSelectPlace: (placeId: string) => void;
}) {
  const theme = useTheme();
  const today = tripTodayIso(snapshot.map.centerLng || 0);
  const { day, kind } = choosePlanDay(snapshot.days, today);
  const stops = day
    ? snapshot.stops.filter((stop) => stop.dayId === day.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];
  const placeById = new Map(snapshot.places.map((place) => [place.id, place]));

  if (!day) {
    return (
      <View style={styles.empty}>
        <Text style={[styles.pageTitle, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>Today</Text>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", textAlign: "center", marginTop: 8 }}>
          This trip has no days yet. Build a plan first.
        </Text>
      </View>
    );
  }

  const heading =
    kind === "today"
      ? `Today · ${labelDate(day.date)}`
      : kind === "next"
        ? `Next day · ${labelDate(day.date)}`
        : `Last day · ${labelDate(day.date)}`;
  const note =
    kind === "next"
      ? "Today is before this trip. Showing the next planned day."
      : kind === "last"
        ? "This trip's dates have passed. Showing the last planned day."
        : null;

  const prevPlace = stops.length > 0 ? placeById.get(stops[0]!.placeId) ?? null : null;

  return (
    <View style={styles.wrap}>
      <Text style={[styles.pageTitle, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>{heading}</Text>
      <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>
        {day.title || `Day ${day.dayNumber}`} · {stops.length === 1 ? "1 stop" : `${stops.length} stops`}
      </Text>
      {note ? (
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>{note}</Text>
      ) : null}
      {stops.length === 0 ? (
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>No stops scheduled for this day yet.</Text>
      ) : (
        stops.map((stop, index) => {
          const place = placeById.get(stop.placeId);
          if (!place) return null;
          const origin = index === 0 ? prevPlace : placeById.get(stops[index - 1]!.placeId) ?? null;
          const mode: TravelMode = (stop.travelMode as TravelMode | null) ?? defaultTravelMode(place, origin);
          return (
            <View key={stop.id} style={[styles.stop, { borderColor: theme.hairline }]}>
              <Text style={{ color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }}>Stop {index + 1}</Text>
              <Pressable onPress={() => onSelectPlace(place.id)}>
                <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 16 }}>{place.name}</Text>
              </Pressable>
              {stop.timeLabel || stop.plannedStart ? (
                <Text style={{ color: theme.muted, fontSize: 13 }}>{stop.timeLabel ?? stop.plannedStart}</Text>
              ) : null}
              <Pressable
                onPress={() => void openAiInAppBrowser(googlePlaceDirectionsUrl(place, mode))}
                style={{ marginTop: 8 }}
              >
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
  pageTitle: { fontSize: 22, lineHeight: 28 },
  stop: { borderWidth: 1, borderRadius: 8, padding: 12, gap: 4 },
});