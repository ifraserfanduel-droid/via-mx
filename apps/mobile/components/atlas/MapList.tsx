import { EVERYWHERE, isCity } from "@via-mx/shared/domain/filing";
import type { ClientMap } from "@via-mx/shared/domain/types";
import { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { CitySearchBox } from "@/components/atlas/CitySearchBox";
import { StoredIcon } from "@/components/icons/ViaIcon";
import { todayIso } from "@via-mx/shared/domain/text";

import { regionOf, type CityChoice } from "@/lib/maps/city-choice";
import { sortTrips, tripStatus, type TripStatus } from "@/lib/maps/map-groups";
import { everyPlace, placeBreakdown, type PlacePoint, type SavedCity } from "@/lib/maps/saved-cities";
import { pixelPress } from "@/lib/ui/pixel-press";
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
  openingId,
  hereId = null,
  savedCities = [],
  onSelectCity,
  onSelect,
  onOpenEverywhere,
  onUseLocation,
  onAddCity,
  onNewTrip,
}: {
  kind: "cities" | "trips";
  maps: ClientMap[];
  /** Every saved place, or null until they have loaded. */
  points: PlacePoint[] | null;
  currentId: string | null;
  /** The map that was picked and is still loading. */
  openingId: string | null;
  /** The city map for where the person is now. */
  hereId?: string | null;
  /** Places saved somewhere without a city map of its own. */
  savedCities?: SavedCity[];
  onSelectCity: (city: SavedCity) => void;
  onSelect: (mapId: string) => void;
  onOpenEverywhere: () => void;
  onUseLocation: () => void;
  onAddCity: (city: CityChoice) => void;
  onNewTrip: () => void;
}) {
  const theme = useTheme();
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const isOpening = (key: string) => openingId !== null && pickedKey === key;
  const pick = (key: string, open: () => void) => () => {
    setPickedKey(key);
    open();
  };
  const pointsOn = (mapId: string) => points?.filter((point) => point.mapId === mapId) ?? null;
  const today = todayIso();
  const ownIds = new Set(maps.filter((map) => (map.accessRole ?? "owner") === "owner").map((map) => map.id));
  const cities = maps
    .filter(isCity)
    .sort((a, b) => Number(b.id === hereId) - Number(a.id === hereId));
  const trips = sortTrips(maps.filter((map) => map.kind === "trip"), today);

  const citySection = (
    <View key="cities" style={styles.group}>
      {/* First in the list, so the choices stay above the keyboard. */}
      <CitySearchBox label="Add a city or town" onChoose={onAddCity} />
      <ListRow
        icon="map"
        title="Everywhere"
        detail="Every place you've saved, on one map"
        count={points ? everyPlace(points, ownIds).length : null}
        current={openingId === null && maps.some((map) => map.id === currentId && map.isEverywhere)}
        opening={isOpening(EVERYWHERE)}
        onPress={pick(EVERYWHERE, onOpenEverywhere)}
      />
      {cities.map((map) => (
        <MapRow
          key={map.id}
          map={map}
          points={pointsOn(map.id)}
          note={map.id === hereId ? "You're here" : null}
          current={openingId === null && map.id === currentId}
          opening={isOpening(map.id)}
          onPress={pick(map.id, () => onSelect(map.id))}
        />
      ))}
      {savedCities.map((city) => (
        <ListRow
          key={`${city.mapId}-${city.name}`}
          opening={isOpening(`${city.mapId}-${city.name}`)}
          icon="neighborhood"
          title={city.name}
          detail={`On ${maps.find((map) => map.id === city.mapId)?.title ?? "your map"}`}
          count={city.count}
          onPress={pick(`${city.mapId}-${city.name}`, () => onSelectCity(city))}
        />
      ))}
          <Pressable
            onPress={onUseLocation}
            accessibilityRole="button"
            style={[styles.row, { borderColor: theme.hairline }]}
          >
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Go to where I am now</Text>
          </Pressable>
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
                current={openingId === null && map.id === currentId}
                opening={isOpening(map.id)}
                onPress={pick(map.id, () => onSelect(map.id))}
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
    <BottomSheetScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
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
  opening,
  onPress,
}: {
  map: ClientMap;
  points: PlacePoint[] | null;
  note: string | null;
  current: boolean;
  opening: boolean;
  onPress: () => void;
}) {
  return (
    <ListRow
      icon={map.coverEmoji}
      title={map.title}
      detail={[regionOf(map), points ? placeBreakdown(points) : ""].filter(Boolean).join(" · ")}
      note={note}
      count={points?.length ?? null}
      current={current}
      opening={opening}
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
  opening = false,
  onPress,
}: {
  icon: string;
  title: string;
  detail: string;
  note?: string | null;
  count: number | null;
  current?: boolean;
  opening?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const ink = opening ? theme.accentInk : theme.text;
  const quiet = opening ? theme.accentInk : theme.muted;
  const line = opening ? "Opening..." : note;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: current || opening, busy: opening }}
      style={({ pressed }) => [
        styles.row,
        {
          borderColor: current || opening ? theme.accent : theme.hairline,
          backgroundColor: opening ? theme.accent : theme.surface,
        },
        pixelPress(pressed, 1),
      ]}
    >
      <StoredIcon value={icon} size={28} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: ink, fontFamily: "PixelifySans_600SemiBold", fontSize: 18 }}>{title}</Text>
        {detail ? <Text style={{ color: quiet, fontSize: 14, marginTop: 2 }}>{detail}</Text> : null}
        {line ? <Text style={{ color: opening ? ink : theme.accent, fontSize: 14, marginTop: 2 }}>{line}</Text> : null}
      </View>
      {count === null ? null : (
        <View style={styles.count}>
          <Text style={{ color: ink, fontSize: 24, fontWeight: "700" }}>{count}</Text>
          <Text style={{ color: quiet, fontSize: 13 }}>{count === 1 ? "place" : "places"}</Text>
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
  newTrip: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
});