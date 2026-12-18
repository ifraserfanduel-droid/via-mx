import React, { useState } from "react";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { isIsoDate } from "@via-mx/shared/plan/dates";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { useTheme } from "@/providers/ThemeProvider";

export function PlanTab({
  snapshot,
  busy,
  planDayId,
  onDay,
  onSetupDays,
  onOpenConnect,
}: {
  snapshot: AtlasSnapshot;
  busy: boolean;
  planDayId: string;
  onDay: (id: string) => void;
  onSetupDays: (start: string, end: string) => void;
  onOpenConnect: () => void;
}) {
  const theme = useTheme();
  const days = [...snapshot.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const startDefault = snapshot.map.startDate ?? "";
  const endDefault = snapshot.map.endDate ?? "";

  if (snapshot.map.kind !== "trip") {
    return (
      <View style={styles.centered}>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>Plans are for trip maps.</Text>
      </View>
    );
  }

  const active = planDayId === "all" ? null : days.find((day) => day.id === planDayId) ?? days[0] ?? null;
  const stops = snapshot.stops
    .filter((stop) => (active ? stop.dayId === active.id : true))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={[styles.heading, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>Plan your trip</Text>
      <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", marginBottom: 12 }}>
        Build days from your route dates, add stops on the Days tab, then use your AI assistant to generate a fuller plan.
      </Text>

      <DaySetupForm
        startDefault={startDefault}
        endDefault={endDefault}
        busy={busy}
        onSubmit={onSetupDays}
        theme={theme}
      />

      <Pressable onPress={onOpenConnect} style={[styles.connectBtn, { borderColor: theme.hairline }]}>
        <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold" }}>Connect AI (external)</Text>
      </Pressable>

      {days.length > 0 ? (
        <View style={styles.dayRow}>
          {days.map((day) => {
            const selected = active?.id === day.id;
            return (
              <Pressable
                key={day.id}
                onPress={() => onDay(day.id)}
                style={[styles.dayChip, { backgroundColor: selected ? theme.text : theme.map }]}
              >
                <Text style={{ color: selected ? "#fff" : theme.text, fontSize: 13 }}>Day {day.dayNumber}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => onDay("all")} style={[styles.dayChip, { backgroundColor: planDayId === "all" ? theme.text : theme.map }]}>
            <Text style={{ color: planDayId === "all" ? "#fff" : theme.text, fontSize: 13 }}>All</Text>
          </Pressable>
        </View>
      ) : null}

      {stops.length === 0 ? (
        <Text style={{ color: theme.muted, marginTop: 12 }}>No stops yet — add places to a day from the Days tab.</Text>
      ) : (
        stops.map((stop, index) => {
          const place = snapshot.places.find((item) => item.id === stop.placeId);
          return (
            <View key={stop.id} style={[styles.stopRow, { borderBottomColor: theme.hairline }]}>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>
                {index + 1}. {place?.name ?? "Place"}
              </Text>
              {stop.plannedStart ? (
                <Text style={{ color: theme.muted, fontSize: 13 }}>{stop.plannedStart}</Text>
              ) : null}
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

function DaySetupForm({
  startDefault,
  endDefault,
  busy,
  onSubmit,
  theme,
}: {
  startDefault: string;
  endDefault: string;
  busy: boolean;
  onSubmit: (start: string, end: string) => void;
  theme: ReturnType<typeof useTheme>;
}) {
  const [start, setStart] = useState(startDefault);
  const [end, setEnd] = useState(endDefault);

  return (
    <View style={styles.setupBox}>
      <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", marginBottom: 8 }}>Trip dates</Text>
      <TextInput
        value={start}
        onChangeText={setStart}
        placeholder="Start YYYY-MM-DD"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <TextInput
        value={end}
        onChangeText={setEnd}
        placeholder="End YYYY-MM-DD"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <Pressable
        disabled={busy || !isIsoDate(start) || !isIsoDate(end)}
        onPress={() => onSubmit(start, end)}
        style={[styles.primary, { backgroundColor: theme.text, opacity: busy ? 0.5 : 1 }]}
      >
        <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Create day rows</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  centered: { padding: 24, alignItems: "center" },
  heading: { fontSize: 22, marginBottom: 4 },
  connectBtn: { borderWidth: 1, borderRadius: 10, padding: 12, marginBottom: 16, alignItems: "center" },
  dayRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  dayChip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  stopRow: { paddingVertical: 10, borderBottomWidth: 1 },
  setupBox: { marginBottom: 16, gap: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "SourceSans3_400Regular",
    fontSize: 16,
  },
  primary: { borderRadius: 8, paddingVertical: 12, alignItems: "center", marginTop: 4 },
});