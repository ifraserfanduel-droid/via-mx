import type { ClientMap, TripType } from "@via-mx/shared/domain/types";
import * as Crypto from "expo-crypto";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { DictationInput } from "@/components/ui/DictationInput";
import { useTheme } from "@/providers/ThemeProvider";

export interface StopDraft {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  stayName: string;
}

export interface RouteDraft {
  tripType: TripType;
  arrivalPlace: string;
  arrivalDate: string;
  departurePlace: string;
  departureDate: string;
  departureTouched: boolean;
  stops: StopDraft[];
}

export function emptyStop(): StopDraft {
  return { id: Crypto.randomUUID(), name: "", startDate: "", endDate: "", stayName: "" };
}

export function freshDraft(tripType: TripType = "city"): RouteDraft {
  return {
    tripType,
    arrivalPlace: "",
    arrivalDate: "",
    departurePlace: "",
    departureDate: "",
    departureTouched: false,
    stops: [emptyStop()],
  };
}

export function RouteEditor({ draft, onChange }: { draft: RouteDraft; onChange: (draft: RouteDraft) => void }) {
  const theme = useTheme();

  function commit(next: RouteDraft) {
    if (!next.departureTouched) {
      const last = [...next.stops].reverse().find((stop) => stop.name.trim());
      if (last) {
        next = {
          ...next,
          departurePlace: last.name,
          departureDate: last.endDate || last.startDate || next.departureDate,
        };
      }
    }
    onChange(next);
  }

  function updateStop(id: string, patch: Partial<StopDraft>) {
    commit({
      ...draft,
      stops: draft.stops.map((stop) => (stop.id === id ? { ...stop, ...patch } : stop)),
    });
  }

  return (
    <View style={styles.wrap}>
      <Text style={[styles.section, { color: theme.muted, fontFamily: "System" }]}>Arrival (optional)</Text>
      <TextInput
        value={draft.arrivalPlace}
        onChangeText={(arrivalPlace) => commit({ ...draft, arrivalPlace })}
        placeholder="Airport or station"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <TextInput
        value={draft.arrivalDate}
        onChangeText={(arrivalDate) => commit({ ...draft, arrivalDate })}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />

      {draft.stops.map((stop, index) => (
        <View key={stop.id} style={styles.stopBlock}>
          <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Stop {index + 1}</Text>
          <DictationInput
            search
            value={stop.name}
            onChangeText={(name) => updateStop(stop.id, { name })}
            placeholder="City or area"
            placeholderTextColor={theme.muted}
            style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
          />
          <TextInput
            value={stop.startDate}
            onChangeText={(startDate) => updateStop(stop.id, { startDate })}
            placeholder="Start YYYY-MM-DD"
            placeholderTextColor={theme.muted}
            style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
          />
          <TextInput
            value={stop.endDate}
            onChangeText={(endDate) => updateStop(stop.id, { endDate })}
            placeholder="End YYYY-MM-DD"
            placeholderTextColor={theme.muted}
            style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
          />
          <TextInput
            value={stop.stayName}
            onChangeText={(stayName) => updateStop(stop.id, { stayName })}
            placeholder="Hotel or stay (optional)"
            placeholderTextColor={theme.muted}
            style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
          />
        </View>
      ))}

      {draft.tripType === "multi-stop" ? (
        <Pressable
          onPress={() => commit({ ...draft, stops: [...draft.stops, emptyStop()] })}
          style={[styles.addStop, { borderColor: theme.hairline }]}
        >
          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Add stop</Text>
        </Pressable>
      ) : null}

      <Text style={[styles.section, { color: theme.muted, fontFamily: "System", marginTop: 8 }]}>Departure</Text>
      <TextInput
        value={draft.departurePlace}
        onChangeText={(departurePlace) => commit({ ...draft, departurePlace, departureTouched: true })}
        placeholder="Leaving from"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <TextInput
        value={draft.departureDate}
        onChangeText={(departureDate) => commit({ ...draft, departureDate, departureTouched: true })}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
    </View>
  );
}

export function draftFromMap(map: ClientMap): RouteDraft {
  const brief = map.tripBrief;
  const stops =
    brief.stops && brief.stops.length > 0
      ? brief.stops.map((stop) => ({
          id: stop.id,
          name: stop.name,
          startDate: stop.startDate ?? "",
          endDate: stop.endDate ?? "",
          stayName: stop.stayName ?? "",
        }))
      : [
          {
            id: Crypto.randomUUID(),
            name: map.destination ?? map.title,
            startDate: map.startDate ?? "",
            endDate: map.endDate ?? "",
            stayName: brief.stayName ?? "",
          },
        ];
  const last = stops[stops.length - 1];
  const departurePlace = brief.departure?.place ?? "";
  return {
    tripType: brief.tripType ?? (stops.length > 1 ? "multi-stop" : "city"),
    arrivalPlace: brief.arrival?.place ?? "",
    arrivalDate: brief.arrival?.date ?? "",
    departurePlace: departurePlace || last?.name || "",
    departureDate: brief.departure?.date ?? last?.endDate ?? "",
    departureTouched: Boolean(departurePlace) && departurePlace.toLowerCase() !== (last?.name ?? "").toLowerCase(),
    stops,
  };
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  section: { fontSize: 13 },
  input: {
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    fontFamily: "System",
  },
  stopBlock: { gap: 6, marginTop: 8 },
  addStop: { borderWidth: 2, borderRadius: 2, padding: 12, alignItems: "center", marginTop: 4 },
});