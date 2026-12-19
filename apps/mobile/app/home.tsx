import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { ClientMap, UserProfile } from "@via-mx/shared/domain/types";
import { emptyProfile } from "@via-mx/shared/profile/model";
import { Redirect } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";

import { AtlasMap } from "@/components/atlas/AtlasMap";
import { DaysTab } from "@/components/atlas/DaysTab";
import { FilterSheet } from "@/components/atlas/FilterSheet";
import { LiveLocationPill, PeopleButton, PeopleSheet } from "@/components/atlas/PeopleSheet";
import { PlacesTab } from "@/components/atlas/PlacesTab";
import { UnderlineTabs } from "@/components/atlas/UnderlineTabs";
import { VisitedTab } from "@/components/atlas/VisitedTab";
import { ConnectAiSheet } from "@/components/connect/ConnectAiSheet";
import { DiscoverPanel } from "@/components/discover/DiscoverPanel";
import { PlanTab } from "@/components/plan/PlanTab";
import { TasteSurvey } from "@/components/profile/TasteSurvey";
import { TripSurvey } from "@/components/profile/TripSurvey";
import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { AtlasViewTabs, type AtlasView } from "@/components/shell/AtlasViewTabs";
import { useTripCollab } from "@/hooks/useTripCollab";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import { listOwnedMaps, loadAtlasSnapshot, statsForSnapshot } from "@/lib/atlas/load-atlas";
import { createAtlasMutations, type MutationResult } from "@/lib/atlas/mutations";
import { setupTripPlan } from "@/lib/plan/setup-plan";
import { ensureHometownMap } from "@/lib/profile/plan-trip";
import { loadUserProfile } from "@/lib/profile/profile-store";
import type { AtlasSnapshot, OwnerStats } from "@via-mx/shared/domain/types";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

type JournalTab = "places" | "days" | "plan" | "visited";

function pickMapId(maps: ClientMap[], view: AtlasView, current: string | null): string | null {
  if (view === "discover") return null;
  if (view === "local") {
    const home = maps.find((map) => map.kind === "hometown");
    return home?.id ?? current;
  }
  const trips = maps.filter((map) => map.kind === "trip");
  if (current && trips.some((map) => map.id === current)) return current;
  return trips[0]?.id ?? null;
}

export default function HomeScreen() {
  const theme = useTheme();
  const { loading, session, user, signOut } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [maps, setMaps] = useState<ClientMap[]>([]);
  const [view, setView] = useState<AtlasView>("local");
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<AtlasSnapshot | null>(null);
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [filters, setFilters] = useState<MapFilters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [tab, setTab] = useState<JournalTab>("places");
  const [planDayId, setPlanDayId] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [tasteOpen, setTasteOpen] = useState(false);
  const [tasteEdit, setTasteEdit] = useState(false);
  const [tripOpen, setTripOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const snapPoints = useMemo(() => ["38%", "72%"], []);

  const mapId = view === "discover" ? null : snapshot?.map.id ?? activeMapId;
  const collab = useTripCollab(mapId, user);

  const mutations = useMemo(
    () => (user ? createAtlasMutations(user.id, () => snapshot) : null),
    [user, snapshot],
  );

  const loadMap = useCallback(async (id: string, mapCount: number) => {
    const loaded = await loadAtlasSnapshot(id);
    setSnapshot(loaded);
    setStats(statsForSnapshot(loaded, mapCount));
    setActiveMapId(id);
  }, []);

  const applyMutation = useCallback(
    async (work: Promise<MutationResult<AtlasSnapshot>>) => {
      if (!mutations) return;
      setMutating(true);
      setMutationError(null);
      const result = await work;
      setMutating(false);
      if (result.ok) {
        setSnapshot(result.data);
        setStats(statsForSnapshot(result.data, maps.length));
      } else {
        setMutationError(result.error);
      }
    },
    [mutations, maps.length],
  );

  const refresh = useCallback(async () => {
    if (!user) return;
    setDataLoading(true);
    setBootError(null);
    try {
      const [loadedProfile, loadedMaps] = await Promise.all([loadUserProfile(user.id), listOwnedMaps(user.id)]);
      setProfile(loadedProfile);
      setMaps(loadedMaps);
      if (!loadedProfile.onboardingCompleted) setTasteOpen(true);

      const nextId = pickMapId(loadedMaps, view, activeMapId);
      if (view === "discover" || !nextId) {
        setSnapshot(null);
        setActiveMapId(null);
        setStats({ maps: loadedMaps.length, cities: 0, places: 0, visited: 0, favorites: 0 });
        return;
      }
      await loadMap(nextId, loadedMaps.length);
    } catch (error) {
      setBootError(error instanceof Error ? error.message : "Could not load your maps.");
    } finally {
      setDataLoading(false);
    }
  }, [user, view, activeMapId, loadMap]);

  useEffect(() => {
    if (!user) return;
    void refresh();
  }, [user]);

  useEffect(() => {
    if (!user || dataLoading) return;
    void (async () => {
      const loadedMaps = await listOwnedMaps(user.id);
      setMaps(loadedMaps);
      const nextId = pickMapId(loadedMaps, view, activeMapId);
      if (view === "discover" || !nextId) {
        setSnapshot(null);
        setActiveMapId(null);
        return;
      }
      if (nextId !== snapshot?.map.id) {
        try {
          await loadMap(nextId, loadedMaps.length);
        } catch (error) {
          setBootError(error instanceof Error ? error.message : "Could not load map.");
        }
      }
    })();
  }, [view]);

  const reloadSnapshot = useCallback(async () => {
    if (!user || !mapId) return;
    try {
      const loaded = await loadAtlasSnapshot(mapId);
      setSnapshot(loaded);
      const loadedMaps = await listOwnedMaps(user.id);
      setMaps(loadedMaps);
      setStats(statsForSnapshot(loaded, loadedMaps.length));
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

  async function onTasteSaved(saved: UserProfile) {
    if (!user || !mutations) return;
    setProfile(saved);
    setTasteOpen(false);
    const homeCity = saved.homeCity ?? "";
    if (homeCity) {
      const id = await ensureHometownMap(user.id, homeCity, mutations);
      const loadedMaps = await listOwnedMaps(user.id);
      setMaps(loadedMaps);
      setView("local");
      await loadMap(id, loadedMaps.length);
    }
  }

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

  const showMapChrome = view !== "discover" && snapshot;
  const shown = snapshot ? visiblePlaces(snapshot, filters) : [];
  const filterCount = activeFilterCount(filters);
  const tripMaps = maps.filter((map) => map.kind === "trip");
  const journalOptions: { id: JournalTab; label: string }[] =
    snapshot?.map.kind === "trip"
      ? [
          { id: "places", label: "Places" },
          { id: "days", label: "Days" },
          { id: "plan", label: "Plan" },
          { id: "visited", label: "Visited" },
        ]
      : [
          { id: "places", label: "Places" },
          { id: "days", label: "Days" },
          { id: "visited", label: "Visited" },
        ];

  return (
    <GestureHandlerRootView style={styles.flex}>
      <View style={[styles.flex, { backgroundColor: theme.bg }]}>
        <SafeAreaView edges={["top"]} style={{ borderBottomColor: theme.hairline, borderBottomWidth: 1 }}>
          <View style={styles.mapHeader}>
            <View style={{ flex: 1 }}>
              {showMapChrome || view === "discover" ? (
                <Text style={[styles.mapTitle, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>
                  {showMapChrome ? snapshot!.map.title : "Discover"}
                </Text>
              ) : (
                <ViaMxLogo variant="horizontal" height={28} />
              )}
              {showMapChrome ? (
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>
                  {snapshot!.map.destination ?? snapshot!.map.kind}
                </Text>
              ) : null}
            </View>
            <View style={styles.headerActions}>
              <Pressable onPress={() => setConnectOpen(true)}>
                <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold", fontSize: 13 }}>AI</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setTasteEdit(true);
                  setTasteOpen(true);
                }}
              >
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>Profile</Text>
              </Pressable>
              <Pressable onPress={() => void signOut()}>
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>Sign out</Text>
              </Pressable>
            </View>
          </View>
          <AtlasViewTabs value={view} onChange={setView} />
        </SafeAreaView>

        {view === "trips" && !snapshot ? (
          <View style={[styles.emptyTrips, { flex: 1 }]}>
            <Text style={{ color: theme.text, fontFamily: "Lora_600SemiBold", fontSize: 20 }}>No trips yet</Text>
            <Text style={{ color: theme.muted, textAlign: "center", marginTop: 8, fontFamily: "SourceSans3_400Regular" }}>
              Plan a route with stops and dates. Stay pins are added when we can geocode your hotels.
            </Text>
            <Pressable onPress={() => setTripOpen(true)} style={[styles.primaryBtn, { backgroundColor: theme.text, marginTop: 16 }]}>
              <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Plan a trip</Text>
            </Pressable>
            {tripMaps.length > 0 ? (
              <ScrollView style={{ marginTop: 24, alignSelf: "stretch" }}>
                {tripMaps.map((map) => (
                  <Pressable
                    key={map.id}
                    onPress={() => void loadMap(map.id, maps.length)}
                    style={[styles.tripRow, { borderBottomColor: theme.hairline }]}
                  >
                    <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{map.title}</Text>
                    <Text style={{ color: theme.muted, fontSize: 13 }}>{map.destination ?? "Trip"}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </View>
        ) : null}

        {showMapChrome ? (
          <View style={styles.mapArea}>
            <AtlasMap
              places={shown}
              peoplePins={collab.pins}
              centerLat={snapshot!.map.centerLat}
              centerLng={snapshot!.map.centerLng}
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
        ) : null}

        {view === "local" && !maps.some((map) => map.kind === "hometown") ? (
          <View style={styles.emptyTrips}>
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", textAlign: "center" }}>
              Finish your taste profile to create your local map.
            </Text>
            <Pressable onPress={() => setTasteOpen(true)} style={{ marginTop: 12 }}>
              <Text style={{ color: theme.rose, fontFamily: "SourceSans3_600SemiBold" }}>Open taste survey</Text>
            </Pressable>
          </View>
        ) : null}

        {mutationError ? (
          <Text style={[styles.mutationError, { color: theme.rose, fontFamily: "SourceSans3_400Regular" }]} accessibilityLiveRegion="polite">
            {mutationError}
          </Text>
        ) : null}

        <BottomSheet index={0} snapPoints={snapPoints} backgroundStyle={{ backgroundColor: theme.bg }} handleIndicatorStyle={{ backgroundColor: theme.hairline }}>
          <BottomSheetView style={styles.sheet}>
            {view === "discover" ? (
              <DiscoverPanel homeCity={profile?.homeCity ?? null} />
            ) : showMapChrome ? (
              <>
                <UnderlineTabs value={tab} options={journalOptions} onChange={(id) => setTab(id as JournalTab)} />
                <View style={styles.sheetBody}>
                  {tab === "places" ? (
                    <PlacesTab
                      snapshot={snapshot!}
                      filters={filters}
                      selectedId={selectedId}
                      busy={mutating}
                      onSelect={setSelectedId}
                      onToggleVisited={(placeId, visited) => void applyMutation(mutations!.markVisited(placeId, { visited }))}
                    />
                  ) : null}
                  {tab === "days" ? (
                    <DaysTab
                      snapshot={snapshot!}
                      selectedPlaceId={selectedId}
                      busy={mutating}
                      onSelectPlace={setSelectedId}
                      onAddDay={() => {
                        const dayNumber = snapshot!.days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;
                        void applyMutation(mutations!.upsertTripDay(snapshot!.map.id, { dayNumber, title: `Day ${dayNumber}` }));
                      }}
                      onAddStop={(dayId, placeId) => void applyMutation(mutations!.addItineraryStop(dayId, placeId))}
                    />
                  ) : null}
                  {tab === "plan" && snapshot!.map.kind === "trip" ? (
                    <PlanTab
                      snapshot={snapshot!}
                      busy={mutating}
                      planDayId={planDayId}
                      onDay={setPlanDayId}
                      onOpenConnect={() => setConnectOpen(true)}
                      onSetupDays={(start, end) => {
                        if (!user) return;
                        void (async () => {
                          setMutating(true);
                          try {
                            const next = await setupTripPlan(user.id, snapshot!.map, start, end);
                            setSnapshot(next);
                          } catch (error) {
                            setMutationError(error instanceof Error ? error.message : "Could not set up days.");
                          } finally {
                            setMutating(false);
                          }
                        })();
                      }}
                    />
                  ) : null}
                  {tab === "visited" && stats ? <VisitedTab snapshot={snapshot!} stats={stats} onSelect={setSelectedId} /> : null}
                </View>
              </>
            ) : (
              <View style={styles.emptyTrips}>
                <Text style={{ color: theme.muted }}>Select a map or switch tabs.</Text>
              </View>
            )}
          </BottomSheetView>
        </BottomSheet>

        {view === "trips" && snapshot ? (
          <Pressable onPress={() => setTripOpen(true)} style={[styles.fab, { backgroundColor: theme.text }]}>
            <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>+ Trip</Text>
          </Pressable>
        ) : null}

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

        {user ? (
          <>
            <TasteSurvey
              visible={tasteOpen}
              userId={user.id}
              initialCity={maps.find((map) => map.kind === "hometown")?.destination ?? ""}
              profile={profile ?? emptyProfile()}
              mode={tasteEdit ? "edit" : "onboarding"}
              onClose={() => {
                setTasteOpen(false);
                setTasteEdit(false);
              }}
              onSaved={(saved) => void onTasteSaved(saved)}
            />
            <TripSurvey
              visible={tripOpen}
              userId={user.id}
              profile={profile ?? emptyProfile()}
              onClose={() => setTripOpen(false)}
              onCreated={(next) => {
                void (async () => {
                  const loadedMaps = await listOwnedMaps(user.id);
                  setMaps(loadedMaps);
                  setView("trips");
                  setSnapshot(next);
                  setActiveMapId(next.map.id);
                  setStats(statsForSnapshot(next, loadedMaps.length));
                  setTab("plan");
                })();
              }}
            />
          </>
        ) : null}

        <ConnectAiSheet visible={connectOpen} onClose={() => setConnectOpen(false)} />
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
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 8,
  },
  headerActions: { flexDirection: "row", gap: 12, alignItems: "center", paddingTop: 4 },
  mapTitle: { fontSize: 22 },
  mapArea: { flex: 1, minHeight: 200 },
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
  emptyTrips: { padding: 24, alignItems: "center" },
  primaryBtn: { borderRadius: 8, paddingHorizontal: 20, paddingVertical: 12 },
  tripRow: { paddingVertical: 12, borderBottomWidth: 1, width: "100%" },
  fab: {
    position: "absolute",
    right: 16,
    bottom: "42%",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    zIndex: 30,
  },
});