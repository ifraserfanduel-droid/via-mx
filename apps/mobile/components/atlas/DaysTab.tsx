import type { AtlasSnapshot, ItineraryStopRecord, PlanTravelMode } from "@via-mx/shared/domain/types";
import { googleDirectionsUrl, googlePlaceDirectionsUrl, type TravelMode } from "@via-mx/shared/maps/route";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { useTheme } from "@/providers/ThemeProvider";

const MODES: TravelMode[] = ["walking", "driving", "transit"];

export function DaysTab({
  snapshot,
  selectedPlaceId,
  busy,
  onSelectPlace,
  onAddDay,
  onAddStop,
  onRemoveStop,
  onReorderStop,
  onUpdateStop,
}: {
  snapshot: AtlasSnapshot;
  selectedPlaceId: string | null;
  busy?: boolean;
  onSelectPlace: (id: string) => void;
  onAddDay: () => void;
  onAddStop: (dayId: string, placeId: string) => void;
  onRemoveStop: (stopId: string) => void;
  onReorderStop: (dayId: string, orderedStopIds: string[]) => void;
  onUpdateStop: (
    stopId: string,
    patch: { timeLabel?: string | null; plannedStart?: string | null; travelMode?: PlanTravelMode | null },
  ) => void;
}) {
  const theme = useTheme();
  const [dayId, setDayId] = useState(snapshot.days[0]?.id ?? "");
  const active = snapshot.days.find((day) => day.id === dayId) ?? snapshot.days[0];
  const stops = active
    ? snapshot.stops.filter((stop) => stop.dayId === active.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  async function openDayDirections() {
    const points = stops
      .map((stop) => snapshot.places.find((place) => place.id === stop.placeId))
      .filter((place): place is NonNullable<typeof place> => place != null)
      .map((place) => ({ lat: place.lat, lng: place.lng, name: place.name }));
    try {
      const { url } = googleDirectionsUrl(points, "driving");
      await openAiInAppBrowser(url);
    } catch {
      await Linking.openURL("https://www.google.com/maps");
    }
  }

  function move(stop: ItineraryStopRecord, direction: -1 | 1) {
    const index = stops.findIndex((item) => item.id === stop.id);
    const next = index + direction;
    if (next < 0 || next >= stops.length || !active) return;
    const ordered = stops.map((item) => item.id);
    const [id] = ordered.splice(index, 1);
    ordered.splice(next, 0, id);
    onReorderStop(active.id, ordered);
  }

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
          <View style={styles.dayHead}>
            <Text style={[styles.sub, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
              {active.date ?? "No date"}
              {active.title ? ` · ${active.title}` : ""}
            </Text>
            {stops.length > 0 ? (
              <Pressable onPress={() => void openDayDirections()}>
                <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", fontSize: 13 }}>Open route</Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.stopList}>
            {stops.map((stop, index) => {
              const place = snapshot.places.find((item) => item.id === stop.placeId);
              if (!place) return null;
              const mode = (stop.travelMode ?? "walking") as TravelMode;
              return (
                <View key={stop.id} style={[styles.stop, { borderColor: theme.hairline }]}>
                  <Pressable onPress={() => onSelectPlace(place.id)} style={styles.stopTop}>
                    <Text style={[styles.stopIndex, { color: theme.lilac, fontFamily: "SourceSans3_600SemiBold" }]}>{index + 1}</Text>
                    <View style={styles.stopBody}>
                      <Text style={[styles.stopName, { color: theme.text, fontFamily: "SourceSans3_600SemiBold" }]}>{place.name}</Text>
                    </View>
                  </Pressable>
                  <TextInput
                    value={stop.timeLabel ?? stop.plannedStart ?? ""}
                    onChangeText={(value) =>
                      onUpdateStop(stop.id, { timeLabel: value.trim() || null, plannedStart: value.trim() || null })
                    }
                    placeholder="Time (e.g. 10:30)"
                    placeholderTextColor={theme.muted}
                    style={[styles.timeInput, { borderColor: theme.hairline, color: theme.text }]}
                  />
                  <View style={styles.modeRow}>
                    {MODES.map((option) => {
                      const selected = mode === option;
                      return (
                        <Pressable
                          key={option}
                          disabled={busy}
                          onPress={() => onUpdateStop(stop.id, { travelMode: option })}
                          style={[styles.modeChip, { backgroundColor: selected ? theme.text : theme.map }]}
                        >
                          <Text style={{ color: selected ? "#fff" : theme.text, fontSize: 12 }}>{option}</Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      onPress={() => void openAiInAppBrowser(googlePlaceDirectionsUrl(place, mode))}
                      style={{ marginLeft: "auto" }}
                    >
                      <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", fontSize: 13 }}>Directions</Text>
                    </Pressable>
                  </View>
                  <View style={styles.stopActions}>
                    <Pressable disabled={busy || index === 0} onPress={() => move(stop, -1)}>
                      <Text style={{ color: theme.muted }}>Up</Text>
                    </Pressable>
                    <Pressable disabled={busy || index === stops.length - 1} onPress={() => move(stop, 1)}>
                      <Text style={{ color: theme.muted }}>Down</Text>
                    </Pressable>
                    <Pressable disabled={busy} onPress={() => onRemoveStop(stop.id)}>
                      <Text style={{ color: theme.rose }}>Remove</Text>
                    </Pressable>
                  </View>
                </View>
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
  dayChip: { borderWidth: 1, borderRadius: 4, paddingHorizontal: 12, paddingVertical: 8 },
  dayHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sub: { fontSize: 14 },
  stopList: { gap: 8 },
  stop: { borderWidth: 1, borderRadius: 4, padding: 12, gap: 8 },
  stopTop: { flexDirection: "row", gap: 12 },
  stopIndex: { fontSize: 14, width: 20 },
  stopBody: { flex: 1, gap: 2 },
  stopName: { fontSize: 16 },
  timeInput: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, fontFamily: "SourceSans3_400Regular" },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  modeChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  stopActions: { flexDirection: "row", gap: 16 },
  emptyWrap: { padding: 24 },
  empty: { fontSize: 15, textAlign: "center" },
});