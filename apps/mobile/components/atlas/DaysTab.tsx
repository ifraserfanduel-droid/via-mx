import type { AtlasSnapshot, ItineraryStopRecord, PlanTravelMode } from "@via-mx/shared/domain/types";
import { googleDirectionsUrl, googlePlaceDirectionsUrl, type TravelMode } from "@via-mx/shared/maps/route";
import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { useTheme } from "@/providers/ThemeProvider";

const MODES: TravelMode[] = ["walking", "driving", "transit"];

export function DaysTab({
  snapshot,
  busy,
  onSelectPlace,
  onAddDay,
  onAddStop,
  onRemoveStop,
  onReorderStop,
  onUpdateStop,
  onDeleteDay,
}: {
  snapshot: AtlasSnapshot;
  busy?: boolean;
  onSelectPlace: (id: string) => void;
  onAddDay: () => void;
  onAddStop: (dayId: string, placeId: string, timeLabel?: string | null) => void;
  onRemoveStop: (stopId: string) => void;
  onReorderStop: (dayId: string, orderedStopIds: string[]) => void;
  onUpdateStop: (
    stopId: string,
    patch: { timeLabel?: string | null; plannedStart?: string | null; travelMode?: PlanTravelMode | null },
  ) => void;
  onDeleteDay: (dayId: string) => void;
}) {
  const theme = useTheme();
  const [dayId, setDayId] = useState(snapshot.days[0]?.id ?? "");
  const [placeId, setPlaceId] = useState(snapshot.places[0]?.id ?? "");
  const [timeLabel, setTimeLabel] = useState("");
  const [routeMode, setRouteMode] = useState<TravelMode>("walking");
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
      const { url } = googleDirectionsUrl(points, routeMode);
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

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.headRow}>
        <Text style={[styles.heading, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Days</Text>
        <Pressable disabled={busy} onPress={onAddDay} style={styles.addDay}>
          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.accent }}>
            Add day
          </Text>
        </Pressable>
      </View>

      {snapshot.days.length === 0 ? (
        <Text style={[styles.empty, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>Add Day 1 to start an itinerary.</Text>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
            {snapshot.days.map((day) => {
              const selected = day.id === active?.id;
              return (
                <Pressable
                  key={day.id}
                  onPress={() => setDayId(day.id)}
                  style={[styles.dayPill, { backgroundColor: selected ? theme.accent : theme.map }]}
                >
                  <Text style={{ color: selected ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>
                    Day {day.dayNumber}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {active ? (
            <>
              <Text style={[styles.sub, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>
                {active.date ?? "No date"}
                {active.title ? ` · ${active.title}` : ""}
              </Text>
              <View style={styles.stopList}>
                {stops.map((stop, index) => {
                  const place = snapshot.places.find((item) => item.id === stop.placeId);
                  if (!place) return null;
                  const mode = (stop.travelMode ?? "walking") as TravelMode;
                  return (
                    <View key={stop.id} style={[styles.stop, { borderColor: theme.hairline }]}>
                      <Pressable onPress={() => onSelectPlace(place.id)} style={styles.stopTop}>
                        <Text style={[styles.stopMeta, { color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 12 }]}>
                          {stop.timeLabel ?? stop.plannedStart ?? "Unscheduled"}
                        </Text>
                        <Text style={[styles.stopName, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{place.name}</Text>
                      </Pressable>
                      <View style={styles.modeRow}>
                        {MODES.map((option) => {
                          const selected = mode === option;
                          return (
                            <Pressable
                              key={option}
                              disabled={busy}
                              onPress={() => onUpdateStop(stop.id, { travelMode: option })}
                              style={[styles.modeChip, { backgroundColor: selected ? theme.accent : theme.map }]}
                            >
                              <Text style={{ color: selected ? theme.accentInk : theme.text, fontSize: 12 }}>{option}</Text>
                            </Pressable>
                          );
                        })}
                        <Pressable onPress={() => void openAiInAppBrowser(googlePlaceDirectionsUrl(place, mode))} style={{ marginLeft: "auto" }}>
                          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 13 }}>Directions</Text>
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
                  <Text style={[styles.empty, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>No stops on this day.</Text>
                ) : null}
              </View>

              <View style={[styles.addForm, { backgroundColor: theme.map }]}>
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Add a saved place</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
                  {snapshot.places.map((place) => (
                    <Pressable
                      key={place.id}
                      onPress={() => setPlaceId(place.id)}
                      style={[styles.placeChip, { borderColor: placeId === place.id ? theme.accent : theme.hairline }]}
                    >
                      <Text style={{ color: theme.text, fontSize: 13 }} numberOfLines={1}>
                        {place.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <TextInput
                  value={timeLabel}
                  onChangeText={setTimeLabel}
                  placeholder="Time, such as 09:30"
                  placeholderTextColor={theme.muted}
                  style={[styles.timeInput, { borderColor: theme.hairline, color: theme.text }]}
                />
                <Pressable
                  disabled={busy || !placeId}
                  onPress={() => {
                    onAddStop(active.id, placeId, timeLabel.trim() || null);
                    setTimeLabel("");
                  }}
                  style={[styles.primaryBtn, { backgroundColor: theme.accent, opacity: busy || !placeId ? 0.5 : 1 }]}
                >
                  <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Add stop</Text>
                </Pressable>
              </View>

              <View style={styles.routeRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
                  {MODES.map((option) => {
                    const selected = routeMode === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setRouteMode(option)}
                        style={[styles.modeChip, { backgroundColor: selected ? theme.accent : theme.map }]}
                      >
                        <Text style={{ color: selected ? theme.accentInk : theme.text, fontSize: 12 }}>{option}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
                <Pressable disabled={stops.length === 0} onPress={() => void openDayDirections()} style={{ marginTop: 8 }}>
                  <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Open route in Google Maps</Text>
                </Pressable>
              </View>

              <Pressable disabled={busy} onPress={() => onDeleteDay(active.id)} style={{ marginTop: 8 }}>
                <Text style={{ color: theme.rose, fontFamily: "PixelifySans_600SemiBold" }}>Delete this day</Text>
              </Pressable>
            </>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  heading: { fontSize: 20 },
  addDay: { paddingVertical: 4 },
  dayRow: { gap: 8, paddingBottom: 4 },
  dayPill: { borderRadius: 2, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: "center" },
  sub: { fontSize: 14 },
  stopList: { gap: 8 },
  stop: { borderWidth: 2, borderRadius: 2, padding: 12, gap: 8 },
  stopTop: { gap: 2 },
  stopMeta: {},
  stopName: { fontSize: 16 },
  modeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" },
  modeChip: { borderRadius: 2, paddingHorizontal: 10, paddingVertical: 6 },
  stopActions: { flexDirection: "row", gap: 16 },
  addForm: { borderRadius: 2, padding: 12, gap: 10, marginTop: 8 },
  placeChip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 160 },
  timeInput: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 10, paddingVertical: 8, fontFamily: "PixelifySans_400Regular" },
  primaryBtn: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
  routeRow: { marginTop: 8 },
  empty: { fontSize: 15, textAlign: "center" },
});