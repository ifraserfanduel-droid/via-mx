import React, { useState } from "react";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { isIsoDate } from "@via-mx/shared/plan/dates";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import {
  acceptPlanProposal,
  discardPlanProposal,
  generatePlan,
  refreshPlanLegs,
  swapPlanStop,
} from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

export function PlanTab({
  snapshot,
  busy,
  planDayId,
  onDay,
  onSetupDays,
  onOpenConnect,
  onReload,
}: {
  snapshot: AtlasSnapshot;
  busy: boolean;
  planDayId: string;
  onDay: (id: string) => void;
  onSetupDays: (start: string, end: string) => void;
  onOpenConnect: () => void;
  onReload: () => void;
}) {
  const theme = useTheme();
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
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

  async function runPlan(work: () => Promise<unknown>) {
    setPlanBusy(true);
    setPlanError(null);
    try {
      await work();
      onReload();
    } catch (error) {
      setPlanError(error instanceof Error ? error.message : "Plan action failed.");
    } finally {
      setPlanBusy(false);
    }
  }

  const proposal = snapshot.pendingProposal;

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={[styles.heading, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>Plan your trip</Text>
      <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", marginBottom: 12 }}>
        Build days from your route dates, add stops on the Days tab, then generate an AI plan.
      </Text>

      <DaySetupForm startDefault={startDefault} endDefault={endDefault} busy={busy} onSubmit={onSetupDays} theme={theme} />

      {snapshot.map.planSettings && Object.keys(snapshot.map.planSettings).length > 0 ? (
        <Text style={{ color: theme.muted, fontSize: 13, marginBottom: 8 }}>
          Plan settings saved on this trip (edit on web for full controls).
        </Text>
      ) : null}

      <Pressable onPress={onOpenConnect} style={[styles.connectBtn, { borderColor: theme.hairline }]}>
        <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold" }}>Connect AI (external)</Text>
      </Pressable>

      <View style={styles.planActions}>
        <Pressable
          disabled={busy || planBusy}
          onPress={() => void runPlan(() => generatePlan(snapshot.map.id, active?.id ?? null))}
          style={[styles.primary, { backgroundColor: theme.text, opacity: busy || planBusy ? 0.5 : 1 }]}
        >
          <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Generate plan</Text>
        </Pressable>
        <Pressable
          disabled={busy || planBusy || stops.length === 0}
          onPress={() => void runPlan(() => refreshPlanLegs(snapshot.map.id, active?.id ?? null))}
          style={[styles.connectBtn, { borderColor: theme.hairline, marginBottom: 0 }]}
        >
          <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>Refresh travel times</Text>
        </Pressable>
      </View>
      {planBusy ? <ActivityIndicator color={theme.brand} /> : null}
      {planError ? <Text style={{ color: theme.brand }}>{planError}</Text> : null}

      {proposal ? (
        <View style={[styles.proposal, { borderColor: theme.brand }]}>
          <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", fontSize: 12 }}>PROPOSAL</Text>
          <Text style={{ fontFamily: "Lora_600SemiBold", fontSize: 18, color: theme.text }}>{proposal.result.summary}</Text>
          {proposal.result.swap ? (
            proposal.result.swap.alternatives.map((alt, index) => (
              <View key={`${alt.name}-${index}`} style={styles.altRow}>
                <Text style={{ color: theme.text }}>{alt.name}</Text>
                <Pressable
                  disabled={planBusy}
                  onPress={() => void runPlan(() => acceptPlanProposal(snapshot.map.id, proposal.id, index))}
                >
                  <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold" }}>Choose</Text>
                </Pressable>
              </View>
            ))
          ) : (
            <>
              {proposal.result.days.map((day) => (
                <Text key={day.dayId} style={{ color: theme.muted, fontSize: 13 }}>
                  Day {day.dayNumber}: {day.stops.map((stop) => stop.name).join(" · ")}
                </Text>
              ))}
              <Pressable
                disabled={planBusy}
                onPress={() => void runPlan(() => acceptPlanProposal(snapshot.map.id, proposal.id))}
                style={[styles.primary, { backgroundColor: theme.brand, marginTop: 8 }]}
              >
                <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Accept plan</Text>
              </Pressable>
            </>
          )}
          <Pressable disabled={planBusy} onPress={() => void runPlan(() => discardPlanProposal(snapshot.map.id, proposal.id))}>
            <Text style={{ color: theme.muted, marginTop: 8, textDecorationLine: "underline" }}>Discard</Text>
          </Pressable>
        </View>
      ) : null}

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
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>
                  {index + 1}. {place?.name ?? "Place"}
                </Text>
                {stop.plannedStart ? <Text style={{ color: theme.muted, fontSize: 13 }}>{stop.plannedStart}</Text> : null}
              </View>
              <Pressable disabled={planBusy} onPress={() => void runPlan(() => swapPlanStop(snapshot.map.id, stop.id))}>
                <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", fontSize: 13 }}>Swap</Text>
              </Pressable>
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
  planActions: { gap: 8, marginBottom: 12 },
  dayRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12, marginTop: 12 },
  dayChip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  stopRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, borderBottomWidth: 1 },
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
  proposal: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 6, marginBottom: 12 },
  altRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
});