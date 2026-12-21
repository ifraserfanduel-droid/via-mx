import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { choosePlanDay, tripTodayIso } from "@via-mx/shared/plan/dates";
import { googlePlaceDirectionsUrl, defaultTravelMode, type TravelMode } from "@via-mx/shared/maps/route";
import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { scheduleDay } from "@/lib/plan/schedule";
import { useTheme } from "@/providers/ThemeProvider";

export function TodayTab({
  snapshot,
  busy,
  canEdit,
  onSelectPlace,
  onMarkVisited,
  onShare,
}: {
  snapshot: AtlasSnapshot;
  busy?: boolean;
  canEdit?: boolean;
  onSelectPlace: (placeId: string) => void;
  onMarkVisited?: (placeId: string, visitedOn: string) => void;
  onShare?: () => void;
}) {
  const theme = useTheme();
  const today = tripTodayIso(snapshot.map.centerLng || 0);
  const choice = choosePlanDay(snapshot.days, today);
  const day = choice.day;
  const places = useMemo(() => new Map(snapshot.places.map((place) => [place.id, place])), [snapshot.places]);

  if (!day) {
    return (
      <View style={styles.empty}>
        <Text style={[styles.pageTitle, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Today</Text>
        <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", marginTop: 8 }}>
          This trip has no days yet. Build a plan first.
        </Text>
      </View>
    );
  }

  const stops = snapshot.stops.filter((stop) => stop.dayId === day.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const scheduled = scheduleDay({
    date: day.date,
    dayStart: day.dayStart ?? snapshot.map.planSettings?.dayStart ?? "08:30",
    transport: snapshot.map.planSettings?.transport ?? "walk_taxi",
    base: day.baseLat != null && day.baseLng != null ? { lat: day.baseLat, lng: day.baseLng } : null,
    stops: stops.flatMap((stop) => {
      const place = places.get(stop.placeId);
      return place
        ? [
            {
              id: stop.id,
              lat: place.lat,
              lng: place.lng,
              weekdayHours: place.weekdayHours,
              timeLabel: stop.timeLabel,
              durationMin: stop.durationMin,
            },
          ]
        : [];
    }),
  });

  const nextIndex = stops.findIndex((stop) => !places.get(stop.placeId)?.visited);
  const nextStop = nextIndex >= 0 ? stops[nextIndex] : null;
  const nextPlace = nextStop ? places.get(nextStop.placeId) : null;
  const origin =
    nextIndex > 0
      ? places.get(stops[nextIndex - 1]!.placeId) ?? null
      : day.baseLat != null && day.baseLng != null
        ? { lat: day.baseLat, lng: day.baseLng }
        : null;
  const mode: TravelMode = nextPlace ? defaultTravelMode(nextPlace, origin) : "walking";

  const heading =
    choice.kind === "today"
      ? `Today · ${labelDate(day.date)}`
      : choice.kind === "next"
        ? `Next day · ${labelDate(day.date)}`
        : `Last day · ${labelDate(day.date)}`;
  const note =
    choice.kind === "next"
      ? "Today is before this trip. Showing the next planned day."
      : choice.kind === "last"
        ? "This trip's dates have passed. Showing the last planned day."
        : null;

  return (
    <ScrollView contentContainerStyle={styles.wrap}>
      <Text style={[styles.pageTitle, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>{heading}</Text>
      <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>
        Day {day.dayNumber} of {snapshot.days.length}
        {day.title ? ` · ${day.title}` : ""}
      </Text>
      {note ? <Text style={{ color: theme.muted, fontSize: 13 }}>{note}</Text> : null}
      {onShare ? (
        <Pressable onPress={onShare} style={[styles.shareBtn, { backgroundColor: theme.accent }]}>
          <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Share this plan</Text>
        </Pressable>
      ) : null}
      {!canEdit ? (
        <Text style={{ color: theme.muted, fontSize: 13 }}>Companions can follow Today. Editing stays with the host and editors.</Text>
      ) : null}

      {nextPlace && nextStop ? (
        <View style={[styles.nextCard, { borderColor: theme.hairline, backgroundColor: theme.bg }]}>
          <Text style={{ color: theme.accent, fontSize: 12, fontFamily: "PixelifySans_600SemiBold", letterSpacing: 0.5 }}>
            NEXT STOP · {nextIndex + 1} OF {stops.length}
          </Text>
          <Pressable onPress={() => onSelectPlace(nextPlace.id)}>
            <Text style={{ fontFamily: "Silkscreen_700Bold", fontSize: 24, color: theme.text, marginTop: 4 }}>{nextPlace.name}</Text>
          </Pressable>
          <Text style={{ color: theme.muted, fontSize: 14 }}>
            {nextStop.timeLabel || scheduled.find((item) => item.id === nextStop.id)?.plannedStart || "Time open"}
            {nextPlace.address ? ` · ${nextPlace.address}` : ""}
          </Text>
          <View style={styles.nextActions}>
            <Pressable
              onPress={() => void openAiInAppBrowser(googlePlaceDirectionsUrl(nextPlace, mode))}
              style={[styles.directionsBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Directions</Text>
            </Pressable>
            {canEdit && onMarkVisited ? (
              <Pressable
                disabled={busy}
                onPress={() => onMarkVisited(nextPlace.id, today)}
                style={[styles.markBtn, { backgroundColor: theme.accent, opacity: busy ? 0.5 : 1 }]}
              >
                <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Mark visited</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={{ color: theme.muted, fontSize: 12, marginTop: 8 }}>
            Directions open in Google Maps. {mode === "walking" ? "This stop is a walk." : "This stop is a drive."}
          </Text>
        </View>
      ) : (
        <Text style={{ color: theme.muted, fontSize: 14, padding: 12, backgroundColor: theme.map, borderRadius: 2 }}>
          Every stop on this day is marked visited.
        </Text>
      )}

      <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text, marginTop: 8 }}>Rest of today</Text>
      {stops.map((stop, index) => {
        const place = places.get(stop.placeId);
        if (!place) return null;
        const time = place.visited ? "Visited" : stop.timeLabel || scheduled.find((item) => item.id === stop.id)?.plannedStart;
        return (
          <Pressable
            key={stop.id}
            onPress={() => onSelectPlace(place.id)}
            style={[styles.restRow, { minHeight: 44 }]}
          >
            <Text style={{ color: theme.text, flex: 1 }}>
              <Text style={{ color: theme.muted, fontSize: 12 }}>{index + 1} </Text>
              {place.name}
            </Text>
            <Text style={{ color: theme.muted, fontSize: 12 }}>{time}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function labelDate(iso: string | null | undefined): string {
  if (!iso) return "undated";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${iso}T12:00:00Z`),
  );
}

const styles = StyleSheet.create({
  wrap: { padding: 16, gap: 12, paddingBottom: 40 },
  empty: { padding: 24 },
  pageTitle: { fontSize: 24, lineHeight: 30 },
  shareBtn: { borderRadius: 2, paddingVertical: 12, paddingHorizontal: 16, alignSelf: "flex-start" },
  nextCard: { borderWidth: 2, borderRadius: 2, padding: 16, gap: 4 },
  nextActions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  directionsBtn: { borderRadius: 2, paddingVertical: 12, paddingHorizontal: 16 },
  markBtn: { borderRadius: 2, paddingVertical: 12, paddingHorizontal: 16 },
  restRow: { flexDirection: "row", alignItems: "center", gap: 12 },
});