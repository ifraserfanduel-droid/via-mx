import type { ClientMap } from "@via-mx/shared/domain/types";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { todayIso } from "@via-mx/shared/domain/text";

import { sortTrips, tripStatus, type TripStatus } from "@/lib/maps/map-groups";
import { placeBreakdown, type PlacePoint, type SavedCity } from "@/lib/maps/saved-cities";
import { useTheme } from "@/providers/ThemeProvider";

const TRIP_SECTIONS: { status: TripStatus; label: string }[] = [
  { status: "now", label: "On now" },
  { status: "planning", label: "Planning" },
  { status: "done", label: "Done" },
];

/** Your cities or your trips, with how much is saved in each. Picking one opens its map and places. */
export function MapList({
  kind,
  maps,
  points,
  currentId,
  hereId = null,
  savedCities = [],
  onSelectCity,
  onSelect,
  onUseLocation,
  onAddPlace,
  onNewTrip,
}: {
  kind: "cities" | "trips";
  maps: ClientMap[];
  /** Every saved place, or null until they have loaded. */
  points: PlacePoint[] | null;
  currentId: string | null;
  /** The city map for where the person is now. */
  hereId?: string | null;
  /** Places saved somewhere without a city map of its own. */
  savedCities?: SavedCity[];
  onSelectCity: (city: SavedCity) => void;
  onSelect: (mapId: string) => void;
  onUseLocation: () => void;
  onAddPlace: (name: string) => void;
  onNewTrip: () => void;
}) {
  const theme = useTheme();
  const [placeName, setPlaceName] = useState("");
  const pointsOn = (mapId: string) => points?.filter((point) => point.mapId === mapId) ?? null;
  const addPlace = () => {
    const name = placeName.trim();
    if (!name) return;
    setPlaceName("");
    onAddPlace(name);
  };
  const today = todayIso();
  const cities = maps
    .filter((map) => map.kind === "hometown")
    .sort((a, b) => Number(b.id === hereId) - Number(a.id === hereId));
  const trips = sortTrips(maps.filter((map) => map.kind === "trip"), today);

  const citySection = (
    <View key="cities" style={styles.group}>
      {cities.map((map) => (
        <MapRow
          key={map.id}
          map={map}
          points={pointsOn(map.id)}
          note={map.id === hereId ? "You're here" : null}
          current={map.id === currentId}
          onPress={() => onSelect(map.id)}
        />
      ))}
      {savedCities.map((city) => (
        <ListRow
          key={`${city.mapId}-${city.name}`}
          icon="neighborhood"
          title={city.name}
          detail={`On ${maps.find((map) => map.id === city.mapId)?.title ?? "your map"}`}
          count={city.count}
          onPress={() => onSelectCity(city)}
        />
      ))}
          <Pressable
            onPress={onUseLocation}
            accessibilityRole="button"
            style={[styles.row, { borderColor: theme.hairline }]}
          >
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Go to where I am now</Text>
          </Pressable>
          <View style={styles.addRow}>
            <TextInput
              value={placeName}
              onChangeText={setPlaceName}
              onSubmitEditing={addPlace}
              placeholder="Add a city or town"
              placeholderTextColor={theme.muted}
              returnKeyType="done"
              maxLength={60}
              accessibilityLabel="Add a city or town"
              style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "System" }]}
            />
            <Pressable onPress={addPlace} accessibilityRole="button" style={[styles.add, { backgroundColor: theme.accent }]}>
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Add</Text>
            </Pressable>
          </View>
    </View>
  );

  const tripSection = (
    <View key="trips" style={styles.group}>
      {TRIP_SECTIONS.map(({ status, label }) => {
        const matching = trips.filter((trip) => tripStatus(trip, today) === status);
        if (matching.length === 0) return null;
        return (
          <View key={status} style={styles.group}>
            <SectionLabel text={label} />
            {matching.map((map) => (
              <MapRow
                key={map.id}
                map={map}
                points={pointsOn(map.id)}
                note={tripDates(map) || "No dates yet"}
                current={map.id === currentId}
                onPress={() => onSelect(map.id)}
              />
            ))}
          </View>
        );
      })}
      {trips.length === 0 ? <Text style={{ color: theme.muted, fontSize: 15 }}>No trips yet.</Text> : null}
      <Pressable
        onPress={onNewTrip}
        accessibilityRole="button"
        style={[styles.newTrip, { backgroundColor: theme.accent }]}
      >
        <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>+ Plan a trip</Text>
      </Pressable>
    </View>
  );

  return (
    <BottomSheetScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>
        {kind === "trips" ? "Your trips" : "Your cities"}
      </Text>
      {kind === "trips" ? tripSection : citySection}
    </BottomSheetScrollView>
  );
}

function tripDates(map: ClientMap): string {
  return [...new Set([map.startDate, map.endDate].filter(Boolean))].join(" to ");
}

function SectionLabel({ text }: { text: string }) {
  const theme = useTheme();
  return <Text style={[styles.section, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>{text}</Text>;
}

function MapRow({
  map,
  points,
  note,
  current,
  onPress,
}: {
  map: ClientMap;
  points: PlacePoint[] | null;
  note: string | null;
  current: boolean;
  onPress: () => void;
}) {
  return (
    <ListRow
      icon={map.coverEmoji}
      title={map.title}
      detail={points ? placeBreakdown(points) : ""}
      note={note}
      count={points?.length ?? null}
      current={current}
      onPress={onPress}
    />
  );
}

function ListRow({
  icon,
  title,
  detail,
  note = null,
  count,
  current = false,
  onPress,
}: {
  icon: string;
  title: string;
  detail: string;
  note?: string | null;
  count: number | null;
  current?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[styles.row, { borderColor: current ? theme.accent : theme.hairline, backgroundColor: theme.surface }]}
    >
      <StoredIcon value={icon} size={28} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 18 }}>{title}</Text>
        {detail ? <Text style={{ color: theme.muted, fontSize: 14, marginTop: 2 }}>{detail}</Text> : null}
        {note ? <Text style={{ color: theme.accent, fontSize: 14, marginTop: 2 }}>{note}</Text> : null}
      </View>
      {count === null ? null : (
        <View style={styles.count}>
          <Text style={{ color: theme.text, fontSize: 24, fontWeight: "700" }}>{count}</Text>
          <Text style={{ color: theme.muted, fontSize: 13 }}>{count === 1 ? "place" : "places"}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  title: { fontSize: 22, marginBottom: 4 },
  count: { alignItems: "flex-end" },
  list: { padding: 16, gap: 8, paddingBottom: 40 },
  section: { fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginTop: 8, marginBottom: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 2,
    borderRadius: 2,
    padding: 12,
  },
  addRow: { flexDirection: "row", gap: 8 },
  input: { flex: 1, borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10 },
  add: { borderRadius: 2, paddingHorizontal: 16, justifyContent: "center" },
  newTrip: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
});