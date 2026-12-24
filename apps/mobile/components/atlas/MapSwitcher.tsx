import type { ClientMap } from "@via-mx/shared/domain/types";
import { useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { ModalScreen } from "@/components/ui/ModalScreen";
import { todayIso } from "@via-mx/shared/domain/text";

import { sortTrips, tripStatus, type TripStatus } from "@/lib/maps/map-groups";
import type { SavedCity } from "@/lib/maps/saved-cities";
import { useTheme } from "@/providers/ThemeProvider";

const TRIP_SECTIONS: { status: TripStatus; label: string }[] = [
  { status: "now", label: "On now" },
  { status: "planning", label: "Planning" },
  { status: "done", label: "Done" },
];

export function MapSwitcher({
  visible,
  title,
  maps,
  currentId,
  hereId = null,
  tripsFirst = false,
  savedCities = [],
  onSelectCity,
  onClose,
  onSelect,
  onUseLocation,
  onAddPlace,
  onNewTrip,
}: {
  visible: boolean;
  title: string;
  maps: ClientMap[];
  currentId: string | null;
  /** The city map for where the person is now. */
  hereId?: string | null;
  tripsFirst?: boolean;
  /** Places saved somewhere without a city map of its own. */
  savedCities?: SavedCity[];
  onSelectCity?: (city: SavedCity) => void;
  onClose: () => void;
  onSelect: (mapId: string) => void;
  onUseLocation?: () => void;
  onAddPlace?: (name: string) => void;
  onNewTrip: () => void;
}) {
  const theme = useTheme();
  const [placeName, setPlaceName] = useState("");
  // iOS cannot show a second sheet or an alert until this one has finished closing.
  const afterClose = useRef<(() => void) | null>(null);
  const closeThen = (action: () => void) => {
    if (Platform.OS !== "ios") {
      action();
      return;
    }
    afterClose.current = action;
    onClose();
  };
  const onDismiss = () => {
    const action = afterClose.current;
    afterClose.current = null;
    action?.();
  };
  const addPlace = () => {
    const name = placeName.trim();
    if (!name || !onAddPlace) return;
    setPlaceName("");
    closeThen(() => onAddPlace(name));
  };
  const today = todayIso();
  const cities = maps
    .filter((map) => map.kind === "hometown")
    .sort((a, b) => Number(b.id === hereId) - Number(a.id === hereId));
  const trips = sortTrips(maps.filter((map) => map.kind === "trip"), today);

  const citySection = (
    <View key="cities" style={styles.group}>
      <SectionLabel text="Cities" />
      {cities.map((map) => (
        <MapRow
          key={map.id}
          map={map}
          detail={map.id === hereId ? "You're here" : map.destination ?? "City"}
          current={map.id === currentId}
          onPress={() => onSelect(map.id)}
        />
      ))}
      {savedCities.map((city) => (
        <Pressable
          key={`${city.mapId}-${city.name}`}
          onPress={() => onSelectCity?.(city)}
          accessibilityRole="button"
          style={[styles.row, { borderColor: theme.hairline }]}
        >
          <StoredIcon value="neighborhood" size={24} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{city.name}</Text>
            <Text style={{ color: theme.muted, fontSize: 13, fontFamily: "PixelifySans_400Regular" }}>
              {city.count === 1 ? "1 place" : `${city.count} places`} · on {maps.find((map) => map.id === city.mapId)?.title ?? "your map"}
            </Text>
          </View>
        </Pressable>
      ))}
      {onUseLocation && onAddPlace ? (
        <>
          <Pressable
            onPress={() => closeThen(onUseLocation)}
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
              style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "PixelifySans_400Regular" }]}
            />
            <Pressable onPress={addPlace} accessibilityRole="button" style={[styles.add, { backgroundColor: theme.accent }]}>
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Add</Text>
            </Pressable>
          </View>
        </>
      ) : null}
    </View>
  );

  const tripSection = (
    <View key="trips" style={styles.group}>
      {TRIP_SECTIONS.map(({ status, label }) => {
        const matching = trips.filter((trip) => tripStatus(trip, today) === status);
        if (matching.length === 0) return null;
        return (
          <View key={status} style={styles.group}>
            <SectionLabel text={`Trips · ${label}`} />
            {matching.map((map) => (
              <MapRow
                key={map.id}
                map={map}
                detail={[map.destination, tripDates(map)].filter(Boolean).join(" · ") || "No dates yet"}
                current={map.id === currentId}
                onPress={() => onSelect(map.id)}
              />
            ))}
          </View>
        );
      })}
      {trips.length === 0 ? <SectionLabel text="Trips" /> : null}
      <Pressable
        onPress={() => closeThen(onNewTrip)}
        accessibilityRole="button"
        style={[styles.newTrip, { backgroundColor: theme.accent }]}
      >
        <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>+ Plan a trip</Text>
      </Pressable>
    </View>
  );

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose} onDismiss={onDismiss}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>{title}</Text>
          <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
        </View>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {tripsFirst ? [tripSection, citySection] : [citySection, tripSection]}
        </ScrollView>
      </ModalScreen>
    </AppModal>
  );
}

function tripDates(map: ClientMap): string {
  return [...new Set([map.startDate, map.endDate].filter(Boolean))].join(" to ");
}

function SectionLabel({ text }: { text: string }) {
  const theme = useTheme();
  return <Text style={[styles.section, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>{text}</Text>;
}

function MapRow({ map, detail, current, onPress }: { map: ClientMap; detail: string; current: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { borderColor: current ? theme.accent : theme.hairline, backgroundColor: theme.bg }]}
    >
      <StoredIcon value={map.coverEmoji} size={24} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{map.title}</Text>
        <Text style={{ color: theme.muted, fontSize: 13, fontFamily: "PixelifySans_400Regular" }}>
          {detail}
        </Text>
      </View>
      {current ? <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>●</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  title: { fontSize: 18 },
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