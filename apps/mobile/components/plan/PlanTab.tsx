import { ownLists } from "@via-mx/shared/domain/trip-places";
import type {
  AtlasSnapshot,
  ItineraryStopRecord,
  PlanBudget,
  PlanPace,
  PlanSettings,
  PlanTransport,
  SwapAlternative,
} from "@via-mx/shared/domain/types";
import { dayIsOutside, expandDates, isIsoDate } from "@via-mx/shared/plan/dates";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
// Sideways rows need this one: the plain ScrollView loses their swipes to the bottom sheet on Android.
import { ScrollView as SwipeRow } from "react-native-gesture-handler";

import { PostPlaces } from "@/components/atlas/PostPlaces";
import { modeLabel } from "@/lib/plan/estimate";
import { legFor } from "@/lib/plan/leg";
import { scheduleDay } from "@/lib/plan/schedule";
import { dayStyle, shortDate } from "@/lib/plan/visual";
import {
  acceptPlanProposal,
  discardPlanProposal,
  generatePlan,
  refreshPlanLegs,
  setupPlan,
  swapPlanStop,
} from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const PACES: PlanPace[] = ["Relaxed", "Balanced", "Packed"];
const BUDGETS: PlanBudget[] = ["$", "$$", "$$$", "Mix"];
const TRANSPORTS: { id: PlanTransport; label: string }[] = [
  { id: "walk_taxi", label: "Walk + taxi" },
  { id: "bike", label: "Bike" },
  { id: "car", label: "Car" },
];

export function PlanTab({
  snapshot,
  busy,
  planDayId,
  canEdit,
  onDay,
  onReload,
  onSelectPlace,
  onReorderStop,
  onMoveStopToDay,
  onAddStop,
  onRemoveStop,
  onUpdateStop,
}: {
  snapshot: AtlasSnapshot;
  busy: boolean;
  planDayId: string;
  canEdit: boolean;
  onDay: (id: string) => void;
  onReload: () => void;
  onSelectPlace: (id: string) => void;
  onReorderStop: (dayId: string, ordered: string[]) => Promise<void>;
  onMoveStopToDay: (stopId: string, targetDayId: string, confirmDuplicate?: boolean) => Promise<void>;
  onAddStop: (dayId: string, placeId: string, confirmDuplicate?: boolean) => Promise<void>;
  onRemoveStop: (stopId: string) => Promise<void>;
  onUpdateStop: (stopId: string, patch: { locked?: boolean }) => Promise<void>;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(snapshot.days.length === 0);
  const [pasting, setPasting] = useState(false);
  const [planBusy, setPlanBusy] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);
  const refreshed = useRef("");
  const days = [...snapshot.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const showingAll = planDayId === "all";
  const active = showingAll ? null : days.find((day) => day.id === planDayId) ?? days[0] ?? null;

  const needsTimes = snapshot.stops.some((stop, _, all) => {
    const siblings = all.filter((item) => item.dayId === stop.dayId).sort((a, b) => a.sortOrder - b.sortOrder);
    return siblings[0]?.id !== stop.id && stop.travelFromPrevMin == null;
  });

  useEffect(() => {
    if (!canEdit || !needsTimes || refreshed.current === snapshot.map.id) return;
    refreshed.current = snapshot.map.id;
    void runPlan(() => refreshPlanLegs(snapshot.map.id));
  }, [canEdit, needsTimes, snapshot.map.id]);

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

  async function commitOrder(dayId: string, ordered: string[]) {
    await onReorderStop(dayId, ordered);
    await refreshPlanLegs(snapshot.map.id, dayId);
    onReload();
  }

  if (snapshot.map.kind !== "trip") {
    return (
      <View style={styles.centered}>
        <Text style={{ color: theme.muted, fontFamily: "System" }}>Plans are for trip maps.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.heading, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Plan your trip</Text>
          <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 14 }}>
            {snapshot.map.title} · uses the places saved on this map
          </Text>
        </View>
        {days.length > 0 ? (
          <Pressable onPress={() => setEditing((v) => !v)} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>{editing ? "Close setup" : "Edit dates"}</Text>
          </Pressable>
        ) : null}
      </View>

      {snapshot.pendingProposal ? (
        <ProposalCard snapshot={snapshot} planBusy={planBusy} canEdit={canEdit} onRun={runPlan} theme={theme} />
      ) : null}

      {editing ? (
        <PlanSetup
          snapshot={snapshot}
          busy={busy || planBusy}
          canEdit={canEdit}
          onDone={() => setEditing(false)}
          onRun={runPlan}
          theme={theme}
        />
      ) : null}

      {days.length > 0 ? (
        <>
          <SwipeRow horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayChips}>
            {days.map((day, index) => {
              const style = dayStyle(index);
              const selected = active?.id === day.id;
              return (
                <Pressable
                  key={day.id}
                  onPress={() => onDay(day.id)}
                  style={[
                    styles.dayChip,
                    {
                      borderColor: style.color,
                      backgroundColor: selected ? style.color : "transparent",
                    },
                  ]}
                >
                  <Text style={{ color: selected ? "#fff" : style.color, fontSize: 14, fontFamily: "PixelifySans_600SemiBold" }}>
                    Day {index + 1}
                    {day.date ? ` · ${shortDate(day.date)}` : ""}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              onPress={() => onDay("all")}
              style={[
                styles.dayChip,
                {
                  borderColor: theme.hairline,
                  backgroundColor: planDayId === "all" ? theme.accent : "transparent",
                },
              ]}
            >
              <Text style={{ color: planDayId === "all" ? theme.accentInk : theme.text, fontSize: 14 }}>All days</Text>
            </Pressable>
          </SwipeRow>

          {active ? (
            <DayTimeline
              snapshot={snapshot}
              dayId={active.id}
              busy={busy || planBusy}
              canEdit={canEdit}
              onSelectPlace={onSelectPlace}
              onCommitOrder={commitOrder}
              onMoveStopToDay={onMoveStopToDay}
              onAddStop={onAddStop}
              onRemoveStop={onRemoveStop}
              onUpdateStop={onUpdateStop}
              onRun={runPlan}
              theme={theme}
            />
          ) : (
            <View style={{ gap: 8, marginTop: 8 }}>
              {days.map((day, index) => {
                const count = snapshot.stops.filter((stop) => stop.dayId === day.id).length;
                return (
                  <Pressable key={day.id} onPress={() => onDay(day.id)} style={{ minHeight: 44, justifyContent: "center" }}>
                    <Text style={{ color: dayStyle(index).color, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>
                      Day {index + 1}
                      {day.title ? ` · ${day.title}` : ""} · {count === 1 ? "1 stop" : `${count} stops`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </>
      ) : null}

      {canEdit ? (
        <View style={styles.planActions}>
          <Pressable
            disabled={busy || planBusy}
            onPress={() => void runPlan(() => generatePlan(snapshot.map.id))}
            style={[styles.pillPrimary, { backgroundColor: theme.accent, opacity: busy || planBusy ? 0.5 : 1 }]}
          >
            <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Generate plan</Text>
          </Pressable>
          {days.length > 0 ? (
            <Pressable
              disabled={busy || planBusy}
              onPress={() => void runPlan(() => generatePlan(snapshot.map.id, active?.id ?? null))}
              style={[styles.pillOutline, { borderColor: theme.hairline, opacity: busy || planBusy ? 0.5 : 1 }]}
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>
                {active ? "Regenerate day" : "Regenerate trip"}
              </Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => setPasting((v) => !v)} style={{ minHeight: 44, justifyContent: "center" }}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Paste a link</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={{ color: theme.muted, fontSize: 14, marginTop: 8 }}>You can follow this plan. Editing stays with the host and editors.</Text>
      )}

      {pasting && canEdit ? (
        <PostPlaces mapId={snapshot.map.id} lists={ownLists(snapshot.lists)} onSaved={() => { setPasting(false); onReload(); }} />
      ) : null}

      {planBusy ? <ActivityIndicator color={theme.accent} /> : null}
      {planError ? <Text style={{ color: theme.accent }}>{planError}</Text> : null}
    </ScrollView>
  );
}

function PlanSetup({
  snapshot,
  busy,
  canEdit,
  onDone,
  onRun,
  theme,
}: {
  snapshot: AtlasSnapshot;
  busy: boolean;
  canEdit: boolean;
  onDone: () => void;
  onRun: (work: () => Promise<unknown>) => Promise<void>;
  theme: ReturnType<typeof useTheme>;
}) {
  const settings = snapshot.map.planSettings ?? {};
  const [span, setSpan] = useState<"one" | "range">(
    snapshot.map.startDate && snapshot.map.startDate !== snapshot.map.endDate ? "range" : "one",
  );
  const [startDate, setStartDate] = useState(snapshot.map.startDate ?? "");
  const [endDate, setEndDate] = useState(snapshot.map.endDate ?? snapshot.map.startDate ?? "");
  const [pace, setPace] = useState<PlanPace | "">(settings.pace ?? "");
  const [budget, setBudget] = useState<PlanBudget | "">(settings.budget ?? "");
  const [transport, setTransport] = useState<PlanTransport>(settings.transport ?? "walk_taxi");
  const [dietary, setDietary] = useState((settings.dietary ?? []).join(", "));
  const [rankBySources, setRankBySources] = useState(settings.rankBySources !== false);
  const [baseName, setBaseName] = useState(snapshot.map.tripBrief?.stayName ?? "");
  const dates = span === "one" && startDate ? [startDate] : expandDates(startDate, endDate || startDate);
  const outside = snapshot.days.filter(
    (day) => startDate && (endDate || startDate) && dayIsOutside(day, startDate, endDate || startDate),
  );

  return (
    <View style={[styles.setupBox, { backgroundColor: theme.map }]}>
      <Text style={[styles.setupLabel, { color: theme.muted }]}>HOW LONG</Text>
      <View style={styles.spanRow}>
        <Pressable
          onPress={() => setSpan("one")}
          style={[styles.spanBtn, { backgroundColor: span === "one" ? theme.accent : theme.bg }]}
        >
          <Text style={{ color: span === "one" ? theme.accentInk : theme.text }}>One day</Text>
        </Pressable>
        <Pressable
          onPress={() => setSpan("range")}
          style={[styles.spanBtn, { backgroundColor: span === "range" ? theme.accent : theme.bg }]}
        >
          <Text style={{ color: span === "range" ? theme.accentInk : theme.text }}>Whole trip</Text>
        </Pressable>
      </View>
      <Text style={{ color: theme.text, fontSize: 14 }}>From</Text>
      <TextInput
        value={startDate}
        onChangeText={setStartDate}
        placeholder="YYYY-MM-DD"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      {span === "range" ? (
        <>
          <Text style={{ color: theme.text, fontSize: 14 }}>To</Text>
          <TextInput
            value={endDate}
            onChangeText={setEndDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.muted}
            style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
          />
        </>
      ) : null}
      <Text style={{ color: theme.text, fontSize: 14 }}>Where you are staying</Text>
      <TextInput
        value={baseName}
        onChangeText={setBaseName}
        placeholder="Hotel or a saved place"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <Text style={[styles.setupLabel, { color: theme.muted }]}>PACE</Text>
      <View style={styles.chipWrap}>
        {PACES.map((item) => (
          <Pressable
            key={item}
            onPress={() => setPace(item)}
            style={[styles.optChip, { backgroundColor: pace === item ? theme.accent : theme.bg }]}
          >
            <Text style={{ color: pace === item ? theme.accentInk : theme.text }}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={[styles.setupLabel, { color: theme.muted }]}>BUDGET</Text>
      <View style={styles.chipWrap}>
        {BUDGETS.map((item) => (
          <Pressable
            key={item}
            onPress={() => setBudget(item)}
            style={[styles.optChip, { backgroundColor: budget === item ? theme.accent : theme.bg }]}
          >
            <Text style={{ color: budget === item ? theme.accentInk : theme.text }}>{item}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={{ color: theme.text, fontSize: 14 }}>Food needs</Text>
      <TextInput
        value={dietary}
        onChangeText={setDietary}
        placeholder="Vegan, gluten-free"
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <Pressable
        onPress={() => setRankBySources((v) => !v)}
        style={[styles.optChip, { backgroundColor: rankBySources ? theme.accent : theme.bg, alignSelf: "flex-start" }]}
      >
        <Text style={{ color: rankBySources ? theme.accentInk : theme.text }}>Rank places seen in more places</Text>
      </Pressable>
      <Text style={[styles.setupLabel, { color: theme.muted }]}>GETTING AROUND</Text>
      <View style={styles.chipWrap}>
        {TRANSPORTS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => setTransport(item.id)}
            style={[styles.optChip, { backgroundColor: transport === item.id ? theme.accent : theme.bg }]}
          >
            <Text style={{ color: transport === item.id ? theme.accentInk : theme.text }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      {outside.length > 0 ? (
        <Text style={{ color: theme.muted, fontSize: 13 }}>
          {outside.length} existing day{outside.length === 1 ? "" : "s"} sit outside this range. They stay until you remove them from Days.
        </Text>
      ) : null}
      <Pressable
        disabled={busy || !canEdit || !isIsoDate(startDate)}
        onPress={() => {
          const next: PlanSettings = {
            ...settings,
            ...(pace ? { pace } : {}),
            ...(budget ? { budget } : {}),
            transport,
            dietary: dietary
              .split(",")
              .map((item) => item.trim())
              .filter(Boolean),
            rankBySources,
          };
          void onRun(async () => {
            await setupPlan(snapshot.map.id, {
              startDate,
              endDate: span === "one" ? startDate : endDate || startDate,
              settings: next,
              bases: dates.map((date) => ({
                date,
                name: baseName || snapshot.map.tripBrief?.stayName || null,
                lat: snapshot.map.tripBrief?.stayLat ?? null,
                lng: snapshot.map.tripBrief?.stayLng ?? null,
              })),
            });
            onDone();
          });
        }}
        style={[styles.pillPrimary, { backgroundColor: theme.accent, opacity: busy || !isIsoDate(startDate) ? 0.5 : 1 }]}
      >
        <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Build it myself</Text>
      </Pressable>
    </View>
  );
}

function DayTimeline({
  snapshot,
  dayId,
  busy,
  canEdit,
  onSelectPlace,
  onCommitOrder,
  onMoveStopToDay,
  onAddStop,
  onRemoveStop,
  onUpdateStop,
  onRun,
  theme,
}: {
  snapshot: AtlasSnapshot;
  dayId: string;
  busy: boolean;
  canEdit: boolean;
  onSelectPlace: (id: string) => void;
  onCommitOrder: (dayId: string, ordered: string[]) => Promise<void>;
  onMoveStopToDay: (stopId: string, targetDayId: string, confirmDuplicate?: boolean) => Promise<void>;
  onAddStop: (dayId: string, placeId: string, confirmDuplicate?: boolean) => Promise<void>;
  onRemoveStop: (stopId: string) => Promise<void>;
  onUpdateStop: (stopId: string, patch: { locked?: boolean }) => Promise<void>;
  onRun: (work: () => Promise<unknown>) => Promise<void>;
  theme: ReturnType<typeof useTheme>;
}) {
  const day = snapshot.days.find((item) => item.id === dayId);
  const places = useMemo(() => new Map(snapshot.places.map((place) => [place.id, place])), [snapshot.places]);
  const stops = snapshot.stops.filter((stop) => stop.dayId === dayId).sort((a, b) => a.sortOrder - b.sortOrder);
  const [adding, setAdding] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [moveDayFor, setMoveDayFor] = useState<string | null>(null);
  const dayIndex = [...snapshot.days].sort((a, b) => a.dayNumber - b.dayNumber).findIndex((item) => item.id === dayId);

  if (!day) return null;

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
  const byId = new Map(scheduled.map((item) => [item.id, item]));

  function move(stop: ItineraryStopRecord, direction: -1 | 1) {
    const index = stops.findIndex((item) => item.id === stop.id);
    const next = index + direction;
    if (next < 0 || next >= stops.length) return;
    const ordered = stops.map((item) => item.id);
    const [id] = ordered.splice(index, 1);
    ordered.splice(next, 0, id);
    void onCommitOrder(dayId, ordered);
  }

  function dropOn(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const ordered = stops.map((item) => item.id);
    const from = ordered.indexOf(dragId);
    const to = ordered.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ordered.splice(from, 1);
    ordered.splice(to, 0, dragId);
    setDragId(null);
    void onCommitOrder(dayId, ordered);
  }

  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      <View>
        <Text style={{ fontFamily: "Silkscreen_700Bold", fontSize: 20, color: theme.text }}>{day.title || `Day ${day.dayNumber}`}</Text>
        <Text style={{ color: theme.muted, fontSize: 14 }}>
          {stops.length} stops{day.baseName ? ` · staying at ${day.baseName}` : ""}
        </Text>
      </View>
      {dragId ? (
        <Text style={{ color: theme.accent, fontSize: 13 }}>Tap another stop to move it there, or tap again to cancel.</Text>
      ) : null}
      {stops.map((stop, index) => {
        const place = places.get(stop.placeId);
        if (!place) return null;
        const plan = byId.get(stop.id);
        const stored = legFor(snapshot, day, stops, places, index);
        const minutes = stored?.minutes ?? plan?.travelFromPrevMin ?? 0;
        const mode = stored?.mode ?? plan?.travelMode ?? "walking";
        const estimated = stored ? stored.estimated : true;
        const warning = plan?.warning || plan?.legWarning;
        const isDragging = dragId === stop.id;
        return (
          <Pressable
            key={stop.id}
            onLongPress={() => canEdit && setDragId(stop.id)}
            onPress={() => {
              if (dragId) dropOn(stop.id);
              else onSelectPlace(place.id);
            }}
            style={[
              styles.stopCard,
              { borderColor: isDragging ? theme.accent : theme.hairline, backgroundColor: theme.bg },
            ]}
          >
            {index > 0 ? (
              <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>
                {minutes} min {modeLabel(mode, estimated)}
              </Text>
            ) : day.baseName ? (
              <Text style={{ color: theme.muted, fontSize: 12, marginBottom: 6 }}>Leave {day.baseName}</Text>
            ) : null}
            <View style={styles.stopHeader}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={[styles.stopNum, { backgroundColor: dayStyle(Math.max(0, dayIndex)).color }]}>
                    <Text style={{ color: "#fff", fontSize: 12, fontFamily: "PixelifySans_600SemiBold" }}>{index + 1}</Text>
                  </View>
                  <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", flex: 1 }}>{place.name}</Text>
                </View>
                <Text style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}>
                  {stop.timeLabel || plan?.plannedStart || "Time open"}
                  {place.visited ? " · visited" : ""}
                  {stop.locked ? " · locked" : ""}
                </Text>
              </View>
            </View>
            {canEdit ? (
              <View style={styles.stopActions}>
                <StopAction label="Up" disabled={busy || index === 0} onPress={() => move(stop, -1)} />
                <StopAction label="Down" disabled={busy || index === stops.length - 1} onPress={() => move(stop, 1)} />
                <StopAction label="Swap" disabled={busy} onPress={() => void onRun(() => swapPlanStop(snapshot.map.id, stop.id))} />
                <StopAction
                  label={stop.locked ? "Unlock" : "Lock"}
                  disabled={busy}
                  onPress={() => void onUpdateStop(stop.id, { locked: !stop.locked })}
                />
                <StopAction
                  label="Remove"
                  disabled={busy}
                  onPress={() => {
                    const remove = () => void onRemoveStop(stop.id);
                    if (stop.locked) {
                      Alert.alert("Remove locked stop?", "This stop is locked. Remove it anyway?", [
                        { text: "Cancel", style: "cancel" },
                        { text: "Remove", style: "destructive", onPress: remove },
                      ]);
                    } else remove();
                  }}
                />
              </View>
            ) : null}
            {warning ? <Text style={{ color: theme.rose, fontSize: 12, marginTop: 4 }}>{warning}</Text> : null}
            {canEdit && snapshot.days.length > 1 ? (
              <View style={{ marginTop: 8 }}>
                <Pressable onPress={() => setMoveDayFor(moveDayFor === stop.id ? null : stop.id)}>
                  <Text style={{ color: theme.muted, fontSize: 12 }}>Move to day</Text>
                </Pressable>
                {moveDayFor === stop.id ? (
                  <SwipeRow horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 6 }}>
                    {[...snapshot.days]
                      .sort((a, b) => a.dayNumber - b.dayNumber)
                      .map((item, itemIndex) => (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            if (item.id === day.id) return;
                            const duplicate = snapshot.stops.some((s) => s.dayId === item.id && s.placeId === stop.placeId);
                            const run = (confirm: boolean) => {
                              void onMoveStopToDay(stop.id, item.id, confirm);
                              setMoveDayFor(null);
                            };
                            if (stop.locked) {
                              Alert.alert("Move locked stop?", "This stop is locked. Move it anyway?", [
                                { text: "Cancel", style: "cancel" },
                                {
                                  text: "Move",
                                  onPress: () => {
                                    if (duplicate) {
                                      Alert.alert("Already on that day", "That place is already on that day. Move it anyway?", [
                                        { text: "Cancel", style: "cancel" },
                                        { text: "Move", onPress: () => run(true) },
                                      ]);
                                    } else run(false);
                                  },
                                },
                              ]);
                            } else if (duplicate) {
                              Alert.alert("Already on that day", "That place is already on that day. Move it anyway?", [
                                { text: "Cancel", style: "cancel" },
                                { text: "Move", onPress: () => run(true) },
                              ]);
                            } else run(false);
                          }}
                          style={[styles.optChip, { borderWidth: 2, borderColor: theme.hairline }]}
                        >
                          <Text style={{ color: theme.text, fontSize: 13 }}>
                            Day {itemIndex + 1}
                            {item.date ? ` · ${shortDate(item.date)}` : ""}
                          </Text>
                        </Pressable>
                      ))}
                  </SwipeRow>
                ) : null}
              </View>
            ) : null}
          </Pressable>
        );
      })}
      {canEdit ? (
        <View style={{ gap: 8 }}>
          <Text style={{ color: theme.muted, fontSize: 13 }}>Add a saved place</Text>
          <SwipeRow horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {snapshot.places.map((place) => (
                <Pressable
                  key={place.id}
                  onPress={() => setAdding(place.id)}
                  style={[styles.optChip, { borderWidth: 2, borderColor: adding === place.id ? theme.accent : theme.hairline }]}
                >
                  <Text style={{ color: theme.text }}>{place.name}</Text>
                </Pressable>
              ))}
            </View>
          </SwipeRow>
          <Pressable
            disabled={busy || !adding}
            onPress={() => {
              const duplicate = stops.some((s) => s.placeId === adding);
              const run = (confirm: boolean) => {
                void onAddStop(dayId, adding, confirm);
              };
              if (duplicate) {
                Alert.alert("Add again?", "That place is already on this day. Add it again?", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Add", onPress: () => run(true) },
                ]);
              } else run(false);
            }}
            style={[styles.pillPrimary, { backgroundColor: theme.accent, opacity: busy || !adding ? 0.5 : 1 }]}
          >
            <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Add</Text>
          </Pressable>
        </View>
      ) : null}
      <Text style={{ color: theme.muted, fontSize: 12 }}>
        Long-press a stop to drag-reorder, or use Up and Down. Travel times update after each change.
      </Text>
    </View>
  );
}

function StopAction({ label, disabled, onPress }: { label: string; disabled?: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable disabled={disabled} onPress={onPress} style={{ paddingHorizontal: 6, paddingVertical: 8, opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ color: theme.accent, fontSize: 12, fontFamily: "PixelifySans_600SemiBold" }}>{label}</Text>
    </Pressable>
  );
}

function ProposalCard({
  snapshot,
  planBusy,
  canEdit,
  onRun,
  theme,
}: {
  snapshot: AtlasSnapshot;
  planBusy: boolean;
  canEdit: boolean;
  onRun: (work: () => Promise<unknown>) => Promise<void>;
  theme: ReturnType<typeof useTheme>;
}) {
  const proposal = snapshot.pendingProposal;
  if (!proposal) return null;
  const swap = proposal.result.swap;
  return (
    <View style={[styles.proposal, { borderColor: theme.accent, backgroundColor: theme.map }]}>
      <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 12 }}>PROPOSAL</Text>
      <Text style={{ fontFamily: "Silkscreen_700Bold", fontSize: 20, color: theme.text }}>{proposal.result.summary}</Text>
      {proposal.result.notices.map((notice) => (
        <Text key={notice} style={{ color: theme.muted, fontSize: 14 }}>
          {notice}
        </Text>
      ))}
      {swap ? (
        swap.alternatives.map((alternative, index) => (
          <View key={`${alternative.name}-${index}`} style={[styles.altCard, { backgroundColor: theme.bg }]}>
            <AlternativeRow alternative={alternative} theme={theme} />
            {canEdit ? (
              <Pressable
                disabled={planBusy}
                onPress={() => void onRun(() => acceptPlanProposal(snapshot.map.id, proposal.id, index))}
                style={[styles.pillPrimary, { backgroundColor: theme.accent, marginTop: 8 }]}
              >
                <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Choose</Text>
              </Pressable>
            ) : null}
          </View>
        ))
      ) : (
        <>
          {proposal.result.days.map((day) => (
            <View key={day.dayId}>
              <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text }}>
                Day {day.dayNumber}
                {day.note ? ` · ${day.note}` : ""}
              </Text>
              {day.stops.map((stop, index) => (
                <Text key={`${stop.placeId ?? index}`} style={{ color: theme.muted, fontSize: 13 }}>
                  {index + 1}. {stop.name}
                  {stop.plannedStart ? ` · ${stop.plannedStart}` : ""}
                  {stop.locked ? " · Locked" : ""}
                </Text>
              ))}
            </View>
          ))}
          {proposal.result.unplaced.map((item) => (
            <Text key={item.placeId} style={{ color: theme.rose, fontSize: 14 }}>
              {item.name}: {item.reason}
            </Text>
          ))}
        </>
      )}
      {canEdit ? (
        <View style={styles.planActions}>
          {swap ? null : (
            <Pressable
              disabled={planBusy}
              onPress={() => void onRun(() => acceptPlanProposal(snapshot.map.id, proposal.id))}
              style={[styles.pillPrimary, { backgroundColor: theme.accent }]}
            >
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Accept</Text>
            </Pressable>
          )}
          <Pressable
            disabled={planBusy}
            onPress={() => void onRun(() => discardPlanProposal(snapshot.map.id, proposal.id))}
            style={[styles.pillOutline, { borderColor: theme.hairline }]}
          >
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Discard</Text>
          </Pressable>
        </View>
      ) : (
        <Text style={{ color: theme.muted, fontSize: 14 }}>This proposal is waiting for someone who can edit the trip.</Text>
      )}
    </View>
  );
}

function AlternativeRow({ alternative, theme }: { alternative: SwapAlternative; theme: ReturnType<typeof useTheme> }) {
  return (
    <View>
      <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text }}>
        {alternative.name}
        {alternative.suggested ? " · Suggested" : ""}
      </Text>
      <Text style={{ color: theme.muted, fontSize: 12 }}>
        {alternative.reason}
        {alternative.sourceBadge ? ` · ${alternative.sourceBadge}` : ""}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  centered: { padding: 24, alignItems: "center" },
  heading: { fontSize: 24, marginBottom: 4 },
  titleRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, marginBottom: 8 },
  dayChips: { gap: 8, paddingVertical: 8 },
  dayChip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 14, paddingVertical: 10, marginRight: 8 },
  planActions: { gap: 8, marginTop: 12, flexWrap: "wrap" },
  pillPrimary: { borderRadius: 2, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center" },
  pillOutline: { borderRadius: 2, paddingVertical: 12, paddingHorizontal: 16, alignItems: "center", borderWidth: 2 },
  setupBox: { borderRadius: 2, padding: 12, gap: 8, marginBottom: 12 },
  setupLabel: { fontSize: 11, fontFamily: "PixelifySans_600SemiBold", letterSpacing: 0.5 },
  spanRow: { flexDirection: "row", gap: 8 },
  spanBtn: { flex: 1, minHeight: 44, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  input: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "System", fontSize: 16 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  optChip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10 },
  stopCard: { borderWidth: 2, borderRadius: 2, padding: 12 },
  stopHeader: { flexDirection: "row", justifyContent: "space-between" },
  stopNum: { width: 24, height: 24, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  stopActions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", marginTop: 8 },
  proposal: { borderWidth: 2, borderRadius: 2, padding: 12, gap: 8, marginBottom: 12 },
  altCard: { borderRadius: 2, padding: 10, marginTop: 6 },
});