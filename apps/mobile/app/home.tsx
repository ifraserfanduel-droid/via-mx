import BottomSheet, { BottomSheetFlatList, BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { emptyFilters, visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { ClientMap, UserProfile } from "@via-mx/shared/domain/types";
import { emptyProfile } from "@via-mx/shared/profile/model";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";

import { AddFromMapSheet, resolveMapPick, type MapPick } from "@/components/atlas/AddFromMapSheet";
import { AddPlaceSheet } from "@/components/atlas/AddPlaceSheet";
import { PasteLinkSheet } from "@/components/atlas/PasteLinkSheet";
import { TripChrome } from "@/components/atlas/TripChrome";
import { AskAiButton } from "@/components/atlas/AskAiButton";
import { AskAiSheet } from "@/components/atlas/AskAiSheet";
import { AtlasMap } from "@/components/atlas/AtlasMap";
import { MapSwitcher } from "@/components/atlas/MapSwitcher";
import { TodayTab } from "@/components/atlas/TodayTab";
import { DaysTab } from "@/components/atlas/DaysTab";
import { FilterBar } from "@/components/atlas/FilterBar";
import { LiveLocationPill, PeopleButton, PeopleSheet } from "@/components/atlas/PeopleSheet";
import { PersonCard } from "@/components/atlas/PersonCard";
import { PlaceCard } from "@/components/atlas/PlaceCard";
import { PlacesTab } from "@/components/atlas/PlacesTab";
import { UnderlineTabs } from "@/components/atlas/UnderlineTabs";
import { VisitedTab } from "@/components/atlas/VisitedTab";
import { ConnectAiSheet } from "@/components/connect/ConnectAiSheet";
import { DiscoverPanel } from "@/components/discover/DiscoverPanel";
import { MapLegend } from "@/components/map/MapLegend";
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

type JournalTab = "places" | "days" | "plan" | "today" | "visited";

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
  const { openMapId } = useLocalSearchParams<{ openMapId?: string }>();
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
  const [askOpen, setAskOpen] = useState(false);
  const [mapSwitcherOpen, setMapSwitcherOpen] = useState(false);
  const [addPlaceOpen, setAddPlaceOpen] = useState(false);
  const [pasteLinkOpen, setPasteLinkOpen] = useState(false);
  const [addFromMapOpen, setAddFromMapOpen] = useState(false);
  const [mapPick, setMapPick] = useState<MapPick | null>(null);
  const [draftPin, setDraftPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [focusLat, setFocusLat] = useState<number | null>(null);
  const [focusLng, setFocusLng] = useState<number | null>(null);
  const bottomSheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => [120, "42%", "92%"], []);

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
    const timer = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(timer);
  }, [user, refresh]);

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

  useEffect(() => {
    const id = Array.isArray(openMapId) ? openMapId[0] : openMapId;
    if (!id || !user || dataLoading) return;
    void (async () => {
      try {
        await loadMap(id, maps.length);
        setView("discover");
        snapSheet(1);
      } catch (error) {
        setMutationError(error instanceof Error ? error.message : "Could not open this map.");
      }
    })();
  }, [openMapId, user, dataLoading, loadMap, maps.length]);

  const journalTab: JournalTab =
    snapshot?.map.kind !== "trip" && (tab === "days" || tab === "plan" || tab === "today") ? "places" : tab;

  function snapSheet(index: number) {
    setSheetIndex(index);
    bottomSheetRef.current?.snapToIndex(index);
  }

  function toggleSheet() {
    snapSheet(sheetIndex >= 2 ? 0 : sheetIndex + 1);
  }

  function selectPlace(id: string) {
    setSelectedPersonId(null);
    setSelectedId(id);
    snapSheet(2);
  }

  function showOnMap(placeId: string) {
    const place = snapshot?.places.find((item) => item.id === placeId);
    if (!place) return;
    setSelectedPersonId(null);
    setSelectedId(place.id);
    setFocusLat(place.lat);
    setFocusLng(place.lng);
    snapSheet(0);
  }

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
        <ActivityIndicator color={theme.brand} />
      </View>
    );
  }

  if (bootError) {
    return (
      <SafeAreaView style={[styles.centered, { backgroundColor: theme.bg, padding: 24 }]}>
        <Text style={{ color: theme.brand, fontFamily: "SourceSans3_400Regular", textAlign: "center" }}>{bootError}</Text>
        <Pressable onPress={() => void refresh()} style={{ marginTop: 16 }}>
          <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.brand }}>
            Retry
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const showMapChrome = view !== "discover" && snapshot;
  const tripChrome = showMapChrome && snapshot!.map.kind === "trip";

  async function startMapPick(coordinate: { latitude: number; longitude: number }) {
    setDraftPin(coordinate);
    const loading: MapPick = { status: "loading", label: "Add this spot", point: { lat: coordinate.latitude, lng: coordinate.longitude } };
    setMapPick(loading);
    setAddFromMapOpen(true);
    const resolved = await resolveMapPick({ lat: coordinate.latitude, lng: coordinate.longitude });
    setMapPick(resolved);
  }
  const shown = snapshot ? visiblePlaces(snapshot, filters) : [];
  const tripMaps = maps.filter((map) => map.kind === "trip");
  const selectedPlace = snapshot?.places.find((place) => place.id === selectedId) ?? null;
  const selectedList = snapshot?.lists.find((list) => list.id === selectedPlace?.listId);
  const selectedPerson = collab.pins.find((pin) => pin.userId === selectedPersonId) ?? null;
  const journalOptions: { id: JournalTab; label: string }[] =
    snapshot?.map.kind === "trip"
      ? [
          { id: "places", label: "Places" },
          { id: "days", label: "Days" },
          { id: "plan", label: "Plan" },
          { id: "today", label: "Today" },
          { id: "visited", label: "Visited" },
        ]
      : [
          { id: "places", label: "Places" },
          { id: "visited", label: "Visited" },
        ];

  const sheetHeader = showMapChrome ? (
    <View>
      <FilterBar snapshot={snapshot!} filters={filters} onChange={setFilters} />
      {selectedPlace ? null : <UnderlineTabs value={journalTab} options={journalOptions} onChange={(id) => setTab(id as JournalTab)} />}
    </View>
  ) : null;

  return (
    <GestureHandlerRootView style={styles.flex}>
      <View style={[styles.flex, { backgroundColor: theme.bg }]}>
        <SafeAreaView edges={["top"]} style={{ borderBottomColor: theme.hairline, borderBottomWidth: 1 }}>
          {tripChrome ? (
            <>
              <View style={styles.headerActionsRow}>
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
              <TripChrome
                snapshot={snapshot!}
                maps={maps}
                mapSwitcherOpen={mapSwitcherOpen}
                onMapSwitcherOpen={() => setMapSwitcherOpen(true)}
                onMapSwitcherClose={() => setMapSwitcherOpen(false)}
                onSelectMap={(id) => {
                  setMapSwitcherOpen(false);
                  void loadMap(id, maps.length);
                }}
                onNewTrip={() => {
                  setMapSwitcherOpen(false);
                  setTripOpen(true);
                }}
                onDeleteMap={() => {
                  if (!mutations || !user) return;
                  void (async () => {
                    setMutating(true);
                    const result = await mutations.deleteMap(snapshot!.map.id);
                    setMutating(false);
                    if (!result.ok) {
                      setMutationError(result.error);
                      return;
                    }
                    const loadedMaps = await listOwnedMaps(user.id);
                    setMaps(loadedMaps);
                    setSnapshot(result.data);
                    setStats(statsForSnapshot(result.data, loadedMaps.length));
                    setActiveMapId(result.data.map.id);
                  })();
                }}
                deleting={mutating}
              />
            </>
          ) : (
            <View style={styles.mapHeader}>
              <View style={{ flex: 1 }}>
                {showMapChrome || view === "discover" ? (
                  <Pressable onPress={() => showMapChrome && setMapSwitcherOpen(true)} disabled={!showMapChrome}>
                    <Text style={[styles.mapTitle, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>
                      {showMapChrome ? snapshot!.map.title : "Discover"}
                    </Text>
                  </Pressable>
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
          )}
          <AtlasViewTabs value={view} onChange={setView} />
        </SafeAreaView>

        {view === "trips" && !snapshot ? (
          <View style={[styles.emptyTrips, { flex: 1 }]}>
            <Text style={{ color: theme.text, fontFamily: "Lora_600SemiBold", fontSize: 20 }}>No trips yet</Text>
            <Text style={{ color: theme.muted, textAlign: "center", marginTop: 8, fontFamily: "SourceSans3_400Regular" }}>
              Plan a route with stops and dates. Stay pins are added when we can geocode your hotels.
            </Text>
            <Pressable onPress={() => setTripOpen(true)} style={[styles.primaryBtn, { backgroundColor: theme.brand, marginTop: 16 }]}>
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
              allPlaces={snapshot!.places}
              lists={snapshot!.lists}
              mapMeta={snapshot!.map}
              peoplePins={collab.pins}
              centerLat={snapshot!.map.centerLat}
              centerLng={snapshot!.map.centerLng}
              selectedId={selectedId}
              selectedPersonId={selectedPersonId}
              focusLat={focusLat}
              focusLng={focusLng}
              draftPin={draftPin}
              onSelect={selectPlace}
              onSelectPerson={(userId) => {
                setSelectedId(null);
                setSelectedPersonId(userId);
              }}
              onMapPress={() => {
                setSelectedId(null);
                setSelectedPersonId(null);
                setDraftPin(null);
              }}
              onLongPress={(coordinate) => void startMapPick(coordinate)}
              onPoiPress={(placeId, coordinate) => {
                const match = snapshot!.places.find((place) => place.googlePlaceId === placeId);
                if (match) selectPlace(match.id);
                else void startMapPick(coordinate);
              }}
              legendSlot={
                <MapLegend
                  places={snapshot!.places}
                  lists={snapshot!.lists}
                  countryCode={mapEmojiContext(snapshot!.map).countryCode}
                  filters={filters}
                  onChange={setFilters}
                />
              }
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
            <AskAiButton tucked={sheetIndex >= 2} onPress={() => setAskOpen(true)} />
          </View>
        ) : null}

        {view === "local" && !maps.some((map) => map.kind === "hometown") ? (
          <View style={styles.emptyTrips}>
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", textAlign: "center" }}>
              Finish your taste profile to create your local map.
            </Text>
            <Pressable onPress={() => setTasteOpen(true)} style={{ marginTop: 12 }}>
              <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold" }}>Open taste survey</Text>
            </Pressable>
          </View>
        ) : null}

        {mutationError ? (
          <Text style={[styles.mutationError, { color: theme.brand, fontFamily: "SourceSans3_400Regular" }]} accessibilityLiveRegion="polite">
            {mutationError}
          </Text>
        ) : null}

        <BottomSheet
          ref={bottomSheetRef}
          index={0}
          snapPoints={snapPoints}
          enableDynamicSizing={false}
          onChange={(index) => setSheetIndex(index)}
          backgroundStyle={{ backgroundColor: theme.bg }}
          handleIndicatorStyle={{ backgroundColor: theme.hairline }}
          handleComponent={() => (
            <Pressable onPress={toggleSheet} accessibilityRole="button" accessibilityLabel="Resize sheet" style={styles.handle}>
              <View style={[styles.handleBar, { backgroundColor: theme.hairline }]} />
            </Pressable>
          )}
        >
          {view === "discover" ? (
            <BottomSheetScrollView contentContainerStyle={styles.sheet}>
              <DiscoverPanel
                homeCity={profile?.homeCity ?? null}
                onOpenMap={(id) => {
                  void (async () => {
                    try {
                      await loadMap(id, maps.length);
                      setView("trips");
                      snapSheet(1);
                    } catch (error) {
                      setMutationError(error instanceof Error ? error.message : "Could not open this map.");
                    }
                  })();
                }}
              />
            </BottomSheetScrollView>
          ) : showMapChrome ? (
            selectedPlace ? (
              <BottomSheetScrollView>
                {sheetHeader}
                <PlaceCard
                  place={selectedPlace}
                  list={selectedList}
                  map={snapshot!.map}
                  sources={snapshot!.sources}
                  notes={snapshot!.notes}
                  busy={mutating}
                  onBack={() => setSelectedId(null)}
                  onShowOnMap={() => showOnMap(selectedPlace.id)}
                  onToggleVisited={() =>
                    void applyMutation(mutations!.markVisited(selectedPlace.id, { visited: !selectedPlace.visited }))
                  }
                  onToggleFavorite={() =>
                    void applyMutation(
                      mutations!.markVisited(selectedPlace.id, {
                        visited: selectedPlace.visited,
                        isFavorite: !selectedPlace.isFavorite,
                      }),
                    )
                  }
                />
              </BottomSheetScrollView>
            ) : journalTab === "places" ? (
              <View style={styles.sheet}>
                {sheetHeader}
                <PlacesTab
                  snapshot={snapshot!}
                  filters={filters}
                  selectedId={selectedId}
                  busy={mutating}
                  ScrollComponent={BottomSheetFlatList}
                  onSelect={selectPlace}
                  onToggleVisited={(placeId, visited) => void applyMutation(mutations!.markVisited(placeId, { visited }))}
                  onToggleFavorite={(placeId, isFavorite) =>
                    void applyMutation(
                      mutations!.markVisited(placeId, {
                        visited: snapshot!.places.find((place) => place.id === placeId)?.visited ?? false,
                        isFavorite,
                      }),
                    )
                  }
                />
              </View>
            ) : (
              <BottomSheetScrollView contentContainerStyle={styles.sheetBody}>
                {sheetHeader}
                {journalTab === "days" ? (
                  <DaysTab
                    snapshot={snapshot!}
                    selectedPlaceId={selectedId}
                    busy={mutating}
                    onSelectPlace={selectPlace}
                    onAddDay={() => {
                      const dayNumber = snapshot!.days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;
                      void applyMutation(mutations!.upsertTripDay(snapshot!.map.id, { dayNumber, title: `Day ${dayNumber}` }));
                    }}
                    onAddStop={(dayId, placeId) => void applyMutation(mutations!.addItineraryStop(dayId, placeId))}
                    onRemoveStop={(stopId) => void applyMutation(mutations!.removeItineraryStop(stopId))}
                    onReorderStop={(dayId, ordered) => void applyMutation(mutations!.reorderItineraryStops(dayId, ordered))}
                    onUpdateStop={(stopId, patch) => void applyMutation(mutations!.updateStopPlan(stopId, patch))}
                  />
                ) : null}
                {journalTab === "today" && snapshot!.map.kind === "trip" ? (
                  <TodayTab snapshot={snapshot!} onSelectPlace={selectPlace} />
                ) : null}
                {journalTab === "plan" && snapshot!.map.kind === "trip" ? (
                  <PlanTab
                    snapshot={snapshot!}
                    busy={mutating}
                    planDayId={planDayId}
                    onDay={setPlanDayId}
                    onOpenConnect={() => setConnectOpen(true)}
                    onReload={() => void reloadSnapshot()}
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
                {journalTab === "visited" && stats ? <VisitedTab snapshot={snapshot!} stats={stats} onSelect={selectPlace} /> : null}
              </BottomSheetScrollView>
            )
          ) : (
            <BottomSheetScrollView contentContainerStyle={styles.emptyTrips}>
              <Text style={{ color: theme.muted }}>Select a map or switch tabs.</Text>
            </BottomSheetScrollView>
          )}
        </BottomSheet>

        {showMapChrome && mutations ? (
          <Pressable onPress={() => setAddPlaceOpen(true)} style={[styles.fab, { backgroundColor: theme.brand }]}>
            <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>+ Place</Text>
          </Pressable>
        ) : null}
        {view === "trips" && snapshot ? (
          <Pressable onPress={() => setTripOpen(true)} style={[styles.fabTrip, { backgroundColor: theme.text }]}>
            <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>+ Trip</Text>
          </Pressable>
        ) : null}

        {!tripChrome ? (
          <MapSwitcher
            visible={mapSwitcherOpen}
            title="Your maps"
            maps={maps}
            currentId={snapshot?.map.id ?? null}
            onClose={() => setMapSwitcherOpen(false)}
            onSelect={(id) => {
              setMapSwitcherOpen(false);
              void loadMap(id, maps.length);
            }}
            onNewTrip={() => {
              setMapSwitcherOpen(false);
              setTripOpen(true);
            }}
          />
        ) : null}

        {snapshot && mutations ? (
          <>
            <AddPlaceSheet
              visible={addPlaceOpen}
              snapshot={snapshot}
              busy={mutating}
              onClose={() => setAddPlaceOpen(false)}
              onPasteLink={() => {
                setAddPlaceOpen(false);
                setPasteLinkOpen(true);
              }}
              onAdd={(input) => {
                void (async () => {
                  await applyMutation(
                    mutations.addPlace({
                      listId: input.listId,
                      name: input.name,
                      lat: input.lat,
                      lng: input.lng,
                      address: input.address,
                      googlePlaceId: input.googlePlaceId,
                      personalNotes: input.notes ?? null,
                    }),
                  );
                  setAddPlaceOpen(false);
                })();
              }}
            />
            <AddFromMapSheet
              visible={addFromMapOpen}
              pick={mapPick}
              snapshot={snapshot}
              busy={mutating}
              onClose={() => {
                setAddFromMapOpen(false);
                setMapPick(null);
                setDraftPin(null);
              }}
              onSave={(input) => {
                void (async () => {
                  await applyMutation(
                    mutations.addPlace({
                      listId: input.listId,
                      name: input.name,
                      lat: input.lat,
                      lng: input.lng,
                      address: input.address,
                      googlePlaceId: input.googlePlaceId,
                      personalNotes: input.notes,
                    }),
                  );
                  setAddFromMapOpen(false);
                  setMapPick(null);
                  setDraftPin(null);
                })();
              }}
            />
            <PasteLinkSheet
              visible={pasteLinkOpen}
              snapshot={snapshot}
              busy={mutating}
              onClose={() => setPasteLinkOpen(false)}
              onCommitted={() => void reloadSnapshot()}
            />
          </>
        ) : null}

        <PeopleSheet
          visible={peopleOpen}
          mapId={mapId}
          userId={user?.id ?? null}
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

        {selectedPerson ? <PersonCard pin={selectedPerson} onClose={() => setSelectedPersonId(null)} /> : null}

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

        <ConnectAiSheet visible={connectOpen} onClose={() => setConnectOpen(false)} onRefresh={() => void reloadSnapshot()} />
        <AskAiSheet
          visible={askOpen}
          map={snapshot?.map ?? null}
          preferredAi={profile?.preferredAi ?? null}
          onClose={() => setAskOpen(false)}
          onRefresh={() => void reloadSnapshot()}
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
    alignItems: "flex-start",
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
    gap: 8,
  },
  headerActions: { flexDirection: "row", gap: 12, alignItems: "center", paddingTop: 4 },
  headerActionsRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "flex-end",
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  mapTitle: { fontSize: 22 },
  mapArea: { flex: 1, minHeight: 200 },
  mapFloatTop: { position: "absolute", right: 12, top: 12, zIndex: 20 },
  mapFloatLive: { position: "absolute", left: 12, top: 12, zIndex: 20 },
  sheet: { flex: 1 },
  sheetBody: { paddingBottom: 24 },
  mutationError: { paddingHorizontal: 16, paddingVertical: 6, fontSize: 14 },
  emptyTrips: { padding: 24, alignItems: "center" },
  primaryBtn: { borderRadius: 8, paddingHorizontal: 20, paddingVertical: 12 },
  tripRow: { paddingVertical: 12, borderBottomWidth: 1, width: "100%" },
  handle: { alignItems: "center", paddingVertical: 10 },
  handleBar: { width: 40, height: 4, borderRadius: 2 },
  fab: {
    position: "absolute",
    right: 16,
    bottom: "46%",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    zIndex: 30,
  },
  fabTrip: {
    position: "absolute",
    right: 16,
    bottom: "38%",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 10,
    zIndex: 30,
  },
});
