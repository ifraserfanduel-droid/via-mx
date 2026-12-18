import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";

import { AtlasMap } from "@/components/atlas/AtlasMap";
import { DaysTab } from "@/components/atlas/DaysTab";
import { FilterSheet } from "@/components/atlas/FilterSheet";
import { LiveLocationPill, PeopleButton, PeopleSheet } from "@/components/atlas/PeopleSheet";
import { PlacesTab } from "@/components/atlas/PlacesTab";
import { UnderlineTabs } from "@/components/atlas/UnderlineTabs";
import { VisitedTab } from "@/components/atlas/VisitedTab";
import { useTripCollab } from "@/hooks/useTripCollab";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import { listOwnedMaps, loadAtlasSnapshot, statsForSnapshot } from "@/lib/atlas/load-atlas";
import { createAtlasMutations, type MutationResult } from "@/lib/atlas/mutations";
import type { AtlasSnapshot, OwnerStats } from "@via-mx/shared/domain/types";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

type JournalTab = "places" | "days" | "visited";

export default function HomeScreen() {
  const theme = useTheme();
  const { loading, session, user, signOut } = useAuth();
  const [snapshot, setSnapshot] = useState<AtlasSnapshot | null>(null);
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [filters, setFilters] = useState<MapFilters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [tab, setTab] = useState<JournalTab>("places");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const snapPoints = useMemo(() => ["38%", "72%"], []);

  const mapId = snapshot?.map.id ?? null;
  const collab = useTripCollab(mapId, user);

  const mutations = useMemo(
    () => (user ? createAtlasMutations(user.id, () => snapshot) : null),
    [user, snapshot],
  );

  const applyMutation = useCallback(
    async (work: Promise<MutationResult<AtlasSnapshot>>) => {
      if (!mutations) return;
      setMutating(true);
      setMutationError(null);
      const result = await work;
      setMutating(false);
      if (result.ok) {
        setSnapshot(result.data);
        setStats(statsForSnapshot(result.data, stats?.maps ?? 1));
      } else {
        setMutationError(result.error);
      }
    },
    [mutations, stats?.maps],
  );

  const refresh = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    setBootError(null);
    try {
      const maps = await listOwnedMaps(user.id);
      const mapId = maps[0]?.id;
      if (!mapId) {
        setSnapshot(null);
        setStats({ maps: 0, cities: 0, places: 0, visited: 0, favorites: 0 });
        return;
      }
      const loaded = await loadAtlasSnapshot(mapId);
      setSnapshot(loaded);
      setStats(statsForSnapshot(loaded, maps.length));
    } catch (error) {
      setBootError(error instanceof Error ? error.message : "Could not load your maps.");
    } finally {
      setDataLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    void refresh();
  }, [user, refresh]);

  const reloadSnapshot = useCallback(async () => {
    if (!user || !mapId) return;
    try {
      const loaded = await loadAtlasSnapshot(mapId);
      setSnapshot(loaded);
      const maps = await listOwnedMaps(user.id);
      setStats(statsForSnapshot(loaded, maps.length));
    } catch (error) {
      setBootError(error instanceof Error ? error.message : "Could not refresh this map.");
    }
  }, [user, mapId]);

  useEffect(() => {
    if (!mapId) return;
    const stop = subscribeMapChanges(mapId, () => {
      void reloadSnapshot();
    });
    return stop;
  }, [mapId, reloadSnapshot]);

  if (!loading && !session) {
    return <Redirect href="/login" />;
  }

  if (loading || dataLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.rose} />
      </View>
    );
  }

  if (bootError) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: theme.bg, padding: 24 }]}>
        <Text style={{ color: theme.rose, fontFamily: "SourceSans3_400Regular", textAlign: "center" }}>{bootError}</Text>
        <Pressable onPress={() => void refresh()} style={{ marginTop: 16 }}>
          <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.rose }}>
            Retry
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!snapshot) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: theme.bg, padding: 24 }]}>
        <Text style={{ color: theme.text, fontFamily: "Lora_600SemiBold", fontSize: 22 }}>No maps yet</Text>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", marginTop: 8, textAlign: "center" }}>
          Create a map in the web app, then open it here.
        </Text>
        <Pressable onPress={() => void signOut()} style={{ marginTop: 20 }}>
          <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.rose }}>
            Sign out
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const shown = visiblePlaces(snapshot, filters);
  const filterCount = activeFilterCount(filters);

  return (
    <GestureHandlerRootView style={styles.flex}>
      <View style={[styles.flex, { backgroundColor: theme.bg }]}>
        <SafeAreaView edges={["top"]} style={[styles.mapHeader, { borderBottomColor: theme.hairline }]}>
          <View>
            <Text style={[styles.mapTitle, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>{snapshot.map.title}</Text>
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>
              {snapshot.map.destination ?? snapshot.map.kind}
            </Text>
          </View>
          <Pressable onPress={() => void signOut()} accessibilityRole="button">
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>Sign out</Text>
          </Pressable>
        </SafeAreaView>

        <View style={styles.mapArea}>
          <AtlasMap
            places={shown}
            peoplePins={collab.pins}
            centerLat={snapshot.map.centerLat}
            centerLng={snapshot.map.centerLng}
            selectedId={selectedId}
            selectedPersonId={selectedPersonId}
            onSelect={(id) => {
              setSelectedPersonId(null);
              setSelectedId(id);
            }}
            onSelectPerson={(userId) => {
              setSelectedId(null);
              setSelectedPersonId(userId);
            }}
          />
          <View style={styles.mapFloatTop}>
            <PeopleButton members={collab.members} onPress={() => setPeopleOpen(true)} />
          </View>
          <View style={styles.mapFloatLive}>
            <LiveLocationPill
              mode={collab.mode}
              busy={collab.busy}
              onPing={() => void collab.ping()}
              onOpen={() => setPeopleOpen(true)}
            />
          </View>
          <View style={[styles.filterRail, { backgroundColor: `${theme.bg}ee` }]}>
            <Pressable onPress={() => setFiltersOpen(true)} accessibilityRole="button">
              <Text style={[styles.filterLink, { color: theme.rose, fontFamily: "SourceSans3_600SemiBold", borderBottomColor: theme.rose }]}>
                Filter{filterCount > 0 ? ` (${filterCount})` : ""}
              </Text>
            </Pressable>
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>
              {shown.length} shown
            </Text>
          </View>
        </View>

        {mutationError ? (
          <Text style={[styles.mutationError, { color: theme.rose, fontFamily: "SourceSans3_400Regular" }]} accessibilityLiveRegion="polite">
            {mutationError}
          </Text>
        ) : null}

        <BottomSheet index={0} snapPoints={snapPoints} backgroundStyle={{ backgroundColor: theme.bg }} handleIndicatorStyle={{ backgroundColor: theme.hairline }}>
          <BottomSheetView style={styles.sheet}>
            <UnderlineTabs
              value={tab}
              options={[
                { id: "places", label: "Places" },
                { id: "days", label: "Days" },
                { id: "visited", label: "Visited" },
              ]}
              onChange={setTab}
            />
            <View style={styles.sheetBody}>
              {tab === "places" ? (
                <PlacesTab
                  snapshot={snapshot}
                  filters={filters}
                  selectedId={selectedId}
                  busy={mutating}
                  onSelect={setSelectedId}
                  onToggleVisited={(placeId, visited) => void applyMutation(mutations!.markVisited(placeId, { visited }))}
                />
              ) : null}
              {tab === "days" ? (
                <DaysTab
                  snapshot={snapshot}
                  selectedPlaceId={selectedId}
                  busy={mutating}
                  onSelectPlace={setSelectedId}
                  onAddDay={() => {
                    const dayNumber = snapshot.days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;
                    void applyMutation(mutations!.upsertTripDay(snapshot.map.id, { dayNumber, title: `Day ${dayNumber}` }));
                  }}
                  onAddStop={(dayId, placeId) => void applyMutation(mutations!.addItineraryStop(dayId, placeId))}
                />
              ) : null}
              {tab === "visited" && stats ? <VisitedTab snapshot={snapshot} stats={stats} onSelect={setSelectedId} /> : null}
            </View>
          </BottomSheetView>
        </BottomSheet>

        <FilterSheet
          visible={filtersOpen}
          filters={filters}
          matchCount={shown.length}
          onChange={setFilters}
          onClose={() => setFiltersOpen(false)}
        />

        <PeopleSheet
          visible={peopleOpen}
          role={collab.role}
          members={collab.members}
          mode={collab.mode}
          note={collab.note}
          status={collab.status}
          busy={collab.busy}
          onClose={() => setPeopleOpen(false)}
          onNote={collab.setNote}
          onMode={(next) => void collab.chooseMode(next)}
          onPing={() => void collab.ping()}
          onRemove={(userId) => void collab.removePerson(userId)}
        />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  mapHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  mapTitle: { fontSize: 22 },
  mapArea: { flex: 1, minHeight: 240 },
  mapFloatTop: { position: "absolute", right: 12, top: 12, zIndex: 20 },
  mapFloatLive: { position: "absolute", left: 12, top: 12, zIndex: 20 },
  filterRail: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 4,
  },
  filterLink: { fontSize: 16, borderBottomWidth: 2, paddingBottom: 2 },
  sheet: { flex: 1 },
  sheetBody: { flex: 1, minHeight: 200 },
  mutationError: { paddingHorizontal: 16, paddingVertical: 6, fontSize: 14 },
});