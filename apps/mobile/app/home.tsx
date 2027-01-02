import { canKeep, ownLists } from "@via-mx/shared/domain/trip-places";
import { suggestShareTitle, type MapShare, type ShareDraft } from "@via-mx/shared/domain/shares";
import BottomSheet, { BottomSheetScrollView } from "@gorhom/bottom-sheet";
import { LIST_COLORS } from "@/lib/demo/list-colors";
import { type PreferredAi } from "@via-mx/shared/ai/launch";
import { fetchConnections } from "@/lib/ai/connection-status";
import { openAiHubForMap } from "@/lib/ai/open-ai-hub";
import { recordUsage } from "@/lib/usage";
import { emptyFilters, visiblePlaces, type MapFilters } from "@via-mx/shared/domain/filters";
import type { ClientMap, PlaceRecord, UserProfile } from "@via-mx/shared/domain/types";
import { emptyProfile } from "@via-mx/shared/profile/model";
import { todayIso } from "@via-mx/shared/domain/text";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useHardwareBack } from "@/hooks/useHardwareBack";
import { closeAndroidAiInAppBrowser } from "@/lib/ai/android-ai-browser-portal";
import { legendPanelScrollMaxHeight, legendSlotBottom } from "@/lib/map/legend-scroll";
import type { WayBack } from "@/lib/map/way-back";
import { planHomeBackPress } from "@/lib/navigation/home-back";
import { useAndroidAiBrowserOpen } from "@/providers/AiBrowserProvider";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import { AddFromMapSheet, resolveMapPick, type MapPick } from "@/components/atlas/AddFromMapSheet";
import { AddPlaceSheet } from "@/components/atlas/AddPlaceSheet";
import { PasteLinkSheet } from "@/components/atlas/PasteLinkSheet";
import { AtlasMap, type AtlasMapHandle } from "@/components/atlas/AtlasMap";
import { MapControlRail } from "@/components/atlas/MapControlRail";
import { PlaceSearchBox } from "@/components/atlas/PlaceSearchBox";
import { MapList } from "@/components/atlas/MapList";
import { SheetBodyHeader } from "@/components/atlas/SheetBodyHeader";
import { RouteBar } from "@/components/atlas/RouteBar";
import { TodayTab } from "@/components/atlas/TodayTab";
import { DaysTab } from "@/components/atlas/DaysTab";
import { FilterBar } from "@/components/atlas/FilterBar";
import { PeopleSheet } from "@/components/atlas/PeopleSheet";
import { PersonCard } from "@/components/atlas/PersonCard";
import { PlaceCard } from "@/components/atlas/PlaceCard";
import { PlacesTab } from "@/components/atlas/PlacesTab";
import { MyShares } from "@/components/atlas/MyShares";
import { SavedNearby, SavedPlacesSheet, useSavedNearby } from "@/components/atlas/SavedPlaces";
import { ShareSheet } from "@/components/atlas/ShareSheet";
import { VisitedTab } from "@/components/atlas/VisitedTab";
import { ConnectAiSheet } from "@/components/connect/ConnectAiSheet";
import { DiscoverPanel } from "@/components/discover/DiscoverPanel";
import { MapLegend } from "@/components/map/MapLegend";
import { MapMenu, MapMenuButton } from "@/components/map/MapMenu";
import { Onboarding, type SetupAnswers } from "@/components/onboarding/Onboarding";
import { PlanTab } from "@/components/plan/PlanTab";
import { TasteSurvey } from "@/components/profile/TasteSurvey";
import { TripSurvey } from "@/components/profile/TripSurvey";
import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { SheetMenu, type AtlasView } from "@/components/shell/SheetMenu";
import { useTripCollab } from "@/hooks/useTripCollab";
import { useSearches } from "@/lib/maps/use-searches";
import { useNewPlaces } from "@/lib/maps/use-new-places";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import { lookupPlace } from "@/lib/google/places";
import { listOwnedMaps, listPlacePoints, loadAtlasSnapshot, statsForSnapshot } from "@/lib/atlas/load-atlas";
import { createAtlasMutations, type MutationResult } from "@/lib/atlas/mutations";
import { patchPreferredAi, refreshPlanLegs } from "@/lib/web-api";
import { ensureHometownMap } from "@/lib/profile/plan-trip";
import { loadUserProfile, saveDisplayName, savePreferredAi, saveTasteProfile } from "@/lib/profile/profile-store";
import type { AtlasSnapshot, OwnerStats } from "@via-mx/shared/domain/types";
import { hasAcceptedTerms } from "@/lib/account/terms";
import { geocodeQuery } from "@/lib/geocode";
import { cityNameAt, readCurrentPlace } from "@/lib/maps/current-place";
import { nameCities, placeClusters, type PlacePoint, type SavedCity } from "@/lib/maps/saved-cities";
import { menuPrompt } from "@/lib/sources/place-menu";
import { EVERYWHERE, isCity, kmBetween, SAME_CITY_KM } from "@via-mx/shared/domain/filing";
import { coarsePoint, localMapAt, pickMapId, type CurrentPlace } from "@/lib/maps/local-map";
import { readDeclinedCity, readLastLocalMap, saveDeclinedCity, saveLastLocalMap } from "@/lib/maps/local-memory";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";
import { IconModeProvider } from "@/components/icons/paint";
import { DEFAULT_ICON_MODE } from "@via-mx/shared/icons/mode";

/** Coming back after this long opens the map where you are, like a fresh start. */
const AWAY_MS = 30 * 60 * 1000;

type JournalTab = "places" | "days" | "plan" | "today" | "visited";

export default function HomeScreen() {
  const theme = useTheme();
  const aiBrowserOpen = useAndroidAiBrowserOpen();
  const { openMapId } = useLocalSearchParams<{ openMapId?: string }>();
  const { loading, session, user, signOut } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [maps, setMaps] = useState<ClientMap[]>([]);
  const [view, setView] = useState<AtlasView>("local");
  const [activeMapId, setActiveMapId] = useState<string | null>(null);
  /** The same id for `refresh` to read, so opening a map does not load everything again. */
  const activeMapIdRef = useRef<string | null>(null);
  const hereRef = useRef<CurrentPlace | null>(null);
  const lastLocalRef = useRef<string | null>(null);
  const locatedRef = useRef(false);
  const [savedCities, setSavedCities] = useState<SavedCity[]>([]);
  const [openCity, setOpenCity] = useState<SavedCity | null>(null);
  const [hereId, setHereId] = useState<string | null>(null);
  /** Opens this map on the person rather than on its places. */
  const [hereStart, setHereStart] = useState<{ mapId: string; lat: number; lng: number } | null>(null);
  const [visit, setVisit] = useState(0);
  const leftAtRef = useRef<number | null>(null);
  const [snapshot, setSnapshot] = useState<AtlasSnapshot | null>(null);
  /** Maps opened since signing in, so going back to one shows it straight away. */
  const openedRef = useRef(new Map<string, AtlasSnapshot>());
  /** The map picked from the list that is still loading. */
  const [openingId, setOpeningId] = useState<string | null>(null);
  const openingRef = useRef<string | null>(null);
  const [stats, setStats] = useState<OwnerStats | null>(null);
  const [bootError, setBootError] = useState<string | null>(null);
  const [dataLoading, setDataLoading] = useState(true);
  const [filters, setFilters] = useState<MapFilters>(emptyFilters);
  const [legendCaptured, setLegendCaptured] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [mapMenuOpen, setMapMenuOpen] = useState(false);
  const [way, setWay] = useState<WayBack>(null);
  const [tab, setTab] = useState<JournalTab>("places");
  const [planDayId, setPlanDayId] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mutating, setMutating] = useState(false);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
  const [tasteOpen, setTasteOpen] = useState(false);
  const [tripOpen, setTripOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  /** The sheet shows your cities or trips instead of the open map. */
  const [mapListOpen, setMapListOpen] = useState(false);
  const [placePoints, setPlacePoints] = useState<PlacePoint[] | null>(null);
  const [addPlaceOpen, setAddPlaceOpen] = useState(false);
  const [pasteLinkOpen, setPasteLinkOpen] = useState(false);
  const [addFromMapOpen, setAddFromMapOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [mapPick, setMapPick] = useState<MapPick | null>(null);
  const [draftPin, setDraftPin] = useState<{ latitude: number; longitude: number } | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const bottomSheetRef = useRef<BottomSheet>(null);
  const mapRef = useRef<AtlasMapHandle>(null);
  const animatedPosition = useSharedValue(0);
  const { height: windowHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [screenHeight, setScreenHeight] = useState(0);
  // The open sheet stops below the status bar and the wordmark, which always stays visible.
  const snapPoints = useMemo(
    () => [CLOSED_SHEET_HEIGHT, screenHeight > 0 ? screenHeight - insets.top - WORDMARK_ROW_HEIGHT : "100%"],
    [insets.top, screenHeight],
  );
  const mapRailStyle = useAnimatedStyle(() => ({
    position: "absolute",
    left: MAP_KEY_WIDTH,
    right: 12,
    bottom: Math.max(12 + insets.bottom, windowHeight - animatedPosition.value + 12),
  }));
  const mapLegendStyle = useAnimatedStyle(() => ({
    bottom: Math.max(12 + insets.bottom, windowHeight - animatedPosition.value + 12),
  }));
  const [legendBottom, setLegendBottom] = useState(() =>
    legendSlotBottom({
      windowHeight,
      bottomInset: insets.bottom,
      sheetIndex: 0,
      topInset: insets.top,
    }),
  );
  useAnimatedReaction(
    () => {
      const sheetTop = animatedPosition.value;
      if (sheetTop < 1 || sheetTop > windowHeight) {
        return Math.max(12 + insets.bottom, 132);
      }
      return Math.max(12 + insets.bottom, windowHeight - sheetTop + 12);
    },
    (next, previous) => {
      if (previous !== null && Math.abs(next - previous) < 4) return;
      scheduleOnRN(setLegendBottom, next);
    },
    [insets.bottom, windowHeight],
  );
  const legendScrollMaxHeight = legendPanelScrollMaxHeight({
    windowHeight,
    legendBottom,
    topInset: insets.top,
  });

  const mapId = snapshot?.map.id ?? activeMapId;
  const collab = useTripCollab(mapId, user);
  const canEdit = collab.role === "owner" || collab.role === "editor";

  const userId = user?.id ?? null;
  const savedNearby = useSavedNearby(userId, snapshot, canEdit);
  const [savedOpen, setSavedOpen] = useState(false);
  /** The trip just made, until its saved places have been offered once. */
  const [newTripId, setNewTripId] = useState<string | null>(null);
  const offerSaved = newTripId !== null && newTripId === snapshot?.map.id && savedNearby.length > 0;
  useEffect(() => {
    if (!offerSaved) return;
    // iPhones drop a pop-up opened while the trip form is still sliding away.
    const timer = setTimeout(() => {
      setSavedOpen(true);
      setNewTripId(null);
    }, 700);
    return () => clearTimeout(timer);
  }, [offerSaved]);

  const mutations = useMemo(
    () => (user ? createAtlasMutations(user.id, () => snapshot) : null),
    [user, snapshot],
  );

  const [sharing, setSharing] = useState<{ draft: ShareDraft; updatedAt: string | null } | null>(null);
  const [sharesKey, setSharesKey] = useState(0);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (snapshot) openedRef.current.set(snapshot.map.id, snapshot);
  }, [snapshot]);

  useEffect(() => {
    const opened = openedRef.current;
    return () => opened.clear();
  }, [user?.id]);

  const showMap = useCallback((loaded: AtlasSnapshot, mapCount: number) => {
    setSnapshot(loaded);
    setFilters((current) => (current.onlyNew || current.searches.length > 0 ? { ...current, onlyNew: false, searches: [] } : current));
    setStats(statsForSnapshot(loaded, mapCount));
    activeMapIdRef.current = loaded.map.id;
    setActiveMapId(loaded.map.id);
  }, []);

  const loadMap = useCallback(
    async (id: string, mapCount: number) => showMap(await loadAtlasSnapshot(id), mapCount),
    [showMap],
  );

  const applyPreferredAi = useCallback(
    (next: PreferredAi) => {
      setProfile((current) => (current ? { ...current, preferredAi: next } : current));
      if (!user) return;
      void patchPreferredAi(next).catch(() => {
        void savePreferredAi(user.id, next)
          .then(setProfile)
          .catch(() => undefined);
      });
    },
    [user],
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
      const [loadedProfile, loadedMaps, lastLocal] = await Promise.all([
        loadUserProfile(user.id),
        listOwnedMaps(user.id),
        readLastLocalMap(user.id),
      ]);
      lastLocalRef.current ??= lastLocal;
      setProfile(loadedProfile);
      setMaps(loadedMaps);

      const nextId = pickMapId(loadedMaps, activeMapIdRef.current, hereRef.current, lastLocalRef.current, todayIso());
      if (!nextId) {
        setSnapshot(null);
        activeMapIdRef.current = null;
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
  }, [user, loadMap]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      void refresh();
    }, 0);
    return () => clearTimeout(timer);
  }, [user, refresh]);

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

  const newIds = useNewPlaces(snapshot?.places ?? NO_PLACES, selectedId);
  const searches = useSearches(snapshot, user?.id ?? null);
  // The place you are looking at stays in the New filter until you close it.
  const atlas = useMemo(
    () => (snapshot ? { ...snapshot, newIds: selectedId ? new Set([...newIds, selectedId]) : newIds, searches } : null),
    [snapshot, newIds, searches, selectedId],
  );

  /** Loads the open map again, leaving the screen as it is when the phone is offline. */
  const catchUp = useCallback(async (): Promise<AtlasSnapshot | null> => {
    if (!mapId) return null;
    try {
      const loaded = await loadAtlasSnapshot(mapId);
      setSnapshot((current) => (current?.map.id === loaded.map.id ? loaded : current));
      return loaded;
    } catch {
      return null;
    }
  }, [mapId]);

  useEffect(() => {
    if (userId) recordUsage("app_opened");
  }, [userId]);

  // Changes made while the app was in the background were never announced to it.
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") leftAtRef.current = Date.now();
      if (state !== "active") return;
      void catchUp();
      if (leftAtRef.current !== null && Date.now() - leftAtRef.current > AWAY_MS) recordUsage("app_opened");
      if (leftAtRef.current !== null && Date.now() - leftAtRef.current > AWAY_MS && !selectedId) {
        locatedRef.current = false;
        setVisit((count) => count + 1);
      }
      leftAtRef.current = null;
    });
    return () => listener.remove();
  }, [catchUp, selectedId]);

  // The assistant can still be adding places after its chat is closed.
  const [aiClosedAt, setAiClosedAt] = useState<number | null>(null);
  useEffect(() => {
    if (aiClosedAt === null) return;
    const timer = setInterval(() => {
      if (Date.now() - aiClosedAt > AI_CATCH_UP_MS) setAiClosedAt(null);
      else void catchUp();
    }, AI_CATCH_UP_EVERY_MS);
    return () => clearInterval(timer);
  }, [aiClosedAt, catchUp]);

  /** Opens Ask AI, then shows whatever was added to the map while it was open. */
  async function askAi(options: Omit<NonNullable<Parameters<typeof openAiHubForMap>[1]>, "onPreferredAi">) {
    if (!snapshot) return;
    const before = new Set(snapshot.places.map((place) => place.id));
    recordUsage("ask_ai_opened");
    await openAiHubForMap(snapshot.map, { ...options, onPreferredAi: applyPreferredAi });
    setAiClosedAt(Date.now());
    const loaded = await catchUp();
    const added = loaded?.places.filter((place) => !before.has(place.id)) ?? [];
    if (added.length === 0) return;
    setFilters(emptyFilters);
    setSelectedId(null);
    snapSheet(0);
    mapRef.current?.fitPlaces(added);
  }

  useEffect(() => {
    const id = Array.isArray(openMapId) ? openMapId[0] : openMapId;
    if (!id || !user || dataLoading) return;
    void (async () => {
      try {
        await loadMap(id, maps.length);
        const own = maps.find((map) => map.id === id);
        setView(own ? (own.kind === "trip" ? "trips" : "local") : "discover");
        snapSheet(1);
        // A trip just joined is not in the list yet.
        setMaps(await listOwnedMaps(user.id));
      } catch (error) {
        setMutationError(error instanceof Error ? error.message : "Could not open this map.");
      }
    })();
  }, [openMapId, user, dataLoading, loadMap, maps.length]);

  useEffect(() => {
    if (!user || snapshot?.map.kind !== "hometown" || snapshot.map.isEverywhere || !maps.some((map) => map.id === snapshot.map.id)) return;
    lastLocalRef.current = snapshot.map.id;
    saveLastLocalMap(user.id, snapshot.map.id);
  }, [user, snapshot?.map.id, snapshot?.map.kind, snapshot?.map.isEverywhere, maps]);

  const selectMap = useCallback(
    async (id: string, list: ClientMap[]) => {
      const map = list.find((item) => item.id === id);
      const opened = openedRef.current.get(id);
      openingRef.current = id;
      if (map) setView(map.kind === "trip" ? "trips" : "local");
      setSelectedId(null);
      if (opened) {
        setOpeningId(null);
        showMap(opened, list.length);
        setMapListOpen(false);
      } else {
        setOpeningId(id);
      }
      try {
        const loaded = await loadAtlasSnapshot(id);
        if (opened) {
          setSnapshot((current) => (current?.map.id === id ? loaded : current));
          return;
        }
        // Another choice was made while this one loaded.
        if (openingRef.current !== id) return;
        showMap(loaded, list.length);
        setMapListOpen(false);
      } catch (error) {
        if (opened || openingRef.current !== id) return;
        setMutationError(error instanceof Error ? error.message : "Could not open this map.");
      }
      setOpeningId(null);
    },
    [showMap],
  );

  // A place saved outside your city maps adds its city to the list.
  const mapsKey = maps.map((map) => map.id).join();
  useEffect(() => {
    if (maps.length === 0) return;
    let stale = false;
    void listPlacePoints(maps.map((map) => map.id))
      .then((points) => {
        if (!stale) setPlacePoints(points);
        return nameCities(placeClusters(maps, points), maps, cityNameAt);
      })
      .then((cities) => {
        if (!stale) setSavedCities(cities);
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [mapsKey, mapListOpen]);

  async function openEverywhere() {
    if (!user || !mutations) return;
    setOpenCity(null);
    setOpeningId(EVERYWHERE);
    openingRef.current = EVERYWHERE;
    const result = await mutations.openEverywhere();
    if (openingRef.current !== EVERYWHERE) return;
    setOpeningId(null);
    if (!result.ok) {
      setMutationError(result.error);
      return;
    }
    setSelectedId(null);
    setView("local");
    showMap(result.data, maps.length);
    setMapListOpen(false);
    setMaps(await listOwnedMaps(user.id).catch(() => maps));
  }

  async function startLocalMap(city: string, center: { lat: number; lng: number }, region = "") {
    if (!user || !mutations) return;
    try {
      const id = await ensureHometownMap(user.id, city, mutations, center, region);
      const loadedMaps = await listOwnedMaps(user.id);
      setMaps(loadedMaps);
      await selectMap(id, loadedMaps);
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : "Could not start this map.");
    }
  }

  function offerLocalMap(city: string, here: CurrentPlace) {
    Alert.alert(`You're in ${city}`, `Start a map for ${city}?`, [
      { text: "Not now", style: "cancel", onPress: () => user && saveDeclinedCity(user.id, city) },
      { text: "Start map", onPress: () => void startLocalMap(city, coarsePoint(here)) },
    ]);
  }

  // Until a new account has a city there is no map to show, so setup takes the whole screen.
  const needsSetup = profile !== null && (!profile.onboardingCompleted || (maps.length === 0 && !snapshot));

  // Once per visit: open the map where the person is.
  useEffect(() => {
    if (!user || needsSetup || dataLoading || locatedRef.current || view !== "local" || maps.length === 0) return;
    locatedRef.current = true;
    void (async () => {
      const here = await readCurrentPlace("if-new");
      if (!here) return;
      hereRef.current = here;
      const found = localMapAt(maps, here);
      setHereId(found);
      setOpenCity(null);
      const openId = found ?? activeMapId;
      if (openId) setHereStart({ mapId: openId, lat: here.lat, lng: here.lng });
      if (found) await selectMap(found, maps);
      else if (here.city && (await readDeclinedCity(user.id)) !== here.city) offerLocalMap(here.city, here);
    })();
  }, [user, needsSetup, dataLoading, view, maps, visit]);

  async function openCurrentLocation() {
    const here = await readCurrentPlace("always");
    if (!here) {
      Alert.alert("Location is off", "Allow location for Via-MX in your phone's settings, or add a city by name.");
      return;
    }
    hereRef.current = here;
    const found = localMapAt(maps, here);
    setHereId(found);
    if (found) await selectMap(found, maps);
    else if (here.city) offerLocalMap(here.city, here);
    else Alert.alert("Couldn't name this place", "Add it by name instead.");
  }

  const journalTab: JournalTab =
    snapshot?.map.kind !== "trip" && (tab === "days" || tab === "plan" || tab === "today") ? "places" : tab;

  function snapSheet(index: number) {
    setSheetIndex(index);
    bottomSheetRef.current?.snapToIndex(index);
  }

  const onHardwareBack = useCallback(() => {
    const result = planHomeBackPress({
      aiBrowserOpen,
      pasteLinkOpen,
      addFromMapOpen,
      addPlaceOpen,
      selectedPersonId,
      connectOpen,
      peopleOpen,
      tasteOpen,
      tripOpen,
      mapListOpen,
      filterSheetOpen,
      mapMenuOpen: mapMenuOpen && sheetIndex < 1,
      mapKeyOpen: legendOpen && sheetIndex < 1,
      selectedPlaceId: selectedId,
      sheetIndex,
    });
    if (!result.handled) return false;
    switch (result.action) {
      case "closeAiBrowser":
        closeAndroidAiInAppBrowser();
        break;
      case "closePasteLink":
        setPasteLinkOpen(false);
        break;
      case "closeAddFromMap":
        setAddFromMapOpen(false);
        setMapPick(null);
        setDraftPin(null);
        break;
      case "closeAddPlace":
        setAddPlaceOpen(false);
        break;
      case "closePersonCard":
        setSelectedPersonId(null);
        break;
      case "closeConnectAi":
        setConnectOpen(false);
        break;
      case "closePeople":
        setPeopleOpen(false);
        break;
      case "closeTaste":
        setTasteOpen(false);
        break;
      case "closeTrip":
        setTripOpen(false);
        break;
      case "closeMapList":
        setMapListOpen(false);
        break;
      case "closeFilterSheet":
        setFilterSheetOpen(false);
        break;
      case "closeMapMenu":
        setMapMenuOpen(false);
        break;
      case "closeMapKey":
        closeLegend();
        break;
      case "closePlaceCard":
        setSelectedId(null);
        break;
      case "collapseBottomSheet":
        snapSheet(0);
        break;
    }
    return true;
  }, [
    aiBrowserOpen,
    pasteLinkOpen,
    addFromMapOpen,
    addPlaceOpen,
    selectedPersonId,
    connectOpen,
    peopleOpen,
    tasteOpen,
    tripOpen,
    mapListOpen,
    filterSheetOpen,
    mapMenuOpen,
    legendOpen,
    selectedId,
    sheetIndex,
  ]);

  useHardwareBack(onHardwareBack);

  function toggleSheet() {
    snapSheet(sheetIndex >= 1 ? 0 : 1);
  }

  function openMenu(next: AtlasView) {
    openingRef.current = null;
    setOpeningId(null);
    setSelectedId(null);
    setSelectedPersonId(null);
    setView(next);
    setMapListOpen(next !== "discover");
    snapSheet(1);
  }

  function closeLegend() {
    setLegendOpen(false);
    setLegendCaptured(false);
  }

  function fromMapMenu(action: () => void) {
    setMapMenuOpen(false);
    action();
  }

  function openProfile() {
    setTasteOpen(true);
  }

  function selectPlace(id: string) {
    setMapListOpen(false);
    setView(snapshot?.map.kind === "trip" ? "trips" : "local");
    setSelectedPersonId(null);
    setSelectedId(id);
    snapSheet(1);
  }

  function startShare(placeIds: string[], listId?: string) {
    if (!snapshot) return;
    setSharing({
      updatedAt: null,
      draft: {
        id: null,
        mapId: snapshot.map.id,
        title: suggestShareTitle(snapshot.map.title, listId ? { ...filters, listId } : filters, snapshot.lists, searches),
        isPublic: true,
        inDiscover: true,
        includeNotes: false,
        placeIds,
      },
    });
  }

  function editShare(share: MapShare) {
    setSharing({ draft: share, updatedAt: share.updatedAt });
  }

  function openPlaceFromSearch(placeId: string) {
    setSelectedId(null);
    setSelectedPersonId(null);
    snapSheet(1);
    const point = {
      lat: snapshot?.map.centerLat ?? 0,
      lng: snapshot?.map.centerLng ?? 0,
    };
    const loading: MapPick = { status: "loading", label: "Looking up this place", point };
    setMapPick(loading);
    setAddFromMapOpen(true);
    void (async () => {
      try {
        const place = await lookupPlace(placeId);
        if (!place) {
          setMapPick({ status: "error", message: "Place not found.", point });
          return;
        }
        setMapPick({ status: "ready", place, point: { lat: place.lat, lng: place.lng } });
      } catch (error) {
        setMapPick({
          status: "error",
          message: error instanceof Error ? error.message : "Lookup failed.",
          point: { lat: snapshot?.map.centerLat ?? 0, lng: snapshot?.map.centerLng ?? 0 },
        });
      }
    })();
  }

  function showOnMap(placeId: string) {
    const place = snapshot?.places.find((item) => item.id === placeId);
    if (!place) return;
    setSelectedPersonId(null);
    setSelectedId(place.id);
    mapRef.current?.focusOn(place.lat, place.lng);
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

  async function finishSetup({ name, city, region, point, here, taste }: SetupAnswers) {
    if (!user || !mutations || !profile) return;
    // The map keeps the middle of the city, never where the person is standing.
    const middle = here ? await geocodeQuery(city) : point;
    const center = middle && kmBetween(middle, point) <= SAME_CITY_KM ? middle : coarsePoint({ ...point, city });
    const id = await ensureHometownMap(user.id, city, mutations, center, region);
    if (name) await saveDisplayName(user.id, name);
    const saved = profile.onboardingCompleted ? profile : await saveTasteProfile(user.id, { homeCity: city, taste });
    const loadedMaps = await listOwnedMaps(user.id);
    // Someone standing in another city is located once the map opens.
    locatedRef.current = here !== null;
    hereRef.current = here;
    if (here) setHereId(id);
    setOpenCity({ name: city, mapId: id, count: 0, lat: point.lat, lng: point.lng });
    setView("local");
    await loadMap(id, loadedMaps.length);
    setMaps(loadedMaps);
    setProfile(saved);
    if (!profile.onboardingCompleted) recordUsage("setup_finished");
    const connections = await fetchConnections().catch(() => null);
    if (Object.keys(connections ?? {}).length === 0) setConnectOpen(true);
  }

  if (!loading && !session) {
    return <Redirect href="/login" />;
  }

  const iconMode = profile?.iconMode ?? DEFAULT_ICON_MODE;

  // Later reloads keep the screen, so the sheet stays where it is.
  if (loading || (dataLoading && maps.length === 0 && !profile)) {
    return (
      <IconModeProvider mode={iconMode}>
        <View style={[styles.centered, { backgroundColor: theme.bg }]}>
          <ActivityIndicator color={theme.accent} />
        </View>
      </IconModeProvider>
    );
  }

  if (needsSetup && user) {
    return (
      <IconModeProvider mode="coloured">
        <Onboarding
          profile={profile}
          initialName={typeof user.user_metadata.full_name === "string" ? user.user_metadata.full_name : ""}
          cityOnly={profile.onboardingCompleted}
          termsAccepted={hasAcceptedTerms(user)}
          onFinish={finishSetup}
          onSignOut={() => void signOut()}
        />
      </IconModeProvider>
    );
  }

  if (bootError) {
    return (
      <IconModeProvider mode={iconMode}>
        <SafeAreaView style={[styles.centered, { backgroundColor: theme.bg, padding: 24 }]}>
          <Text style={{ color: theme.accent, fontFamily: "System", textAlign: "center" }}>{bootError}</Text>
          <Pressable onPress={() => void refresh()} style={{ marginTop: 16 }}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.accent }}>
              Retry
            </Text>
          </Pressable>
        </SafeAreaView>
      </IconModeProvider>
    );
  }

  // The open map stays behind the sheet, whatever the menu is showing.
  const showMapChrome = Boolean(snapshot);

  async function startMapPick(coordinate: { latitude: number; longitude: number }) {
    // The world map has no one city to add to. Share or an open city does that.
    if (snapshot?.map.isEverywhere) return;
    setDraftPin(coordinate);
    const loading: MapPick = { status: "loading", label: "Add this spot", point: { lat: coordinate.latitude, lng: coordinate.longitude } };
    setMapPick(loading);
    setAddFromMapOpen(true);
    const resolved = await resolveMapPick({ lat: coordinate.latitude, lng: coordinate.longitude });
    setMapPick(resolved);
  }
  const shown = atlas ? visiblePlaces(atlas, filters) : [];

  function changeFilters(next: MapFilters) {
    setFilters(next);
    const choseNew = next.onlyNew && !filters.onlyNew;
    const choseSearch = next.searches.length > 0 && next.searches !== filters.searches;
    if (!atlas || !(choseNew || choseSearch)) return;
    const matches = visiblePlaces(atlas, next);
    if (matches.length > 0) mapRef.current?.fitPlaces(matches);
  }
  const tripMaps = maps.filter((map) => map.kind === "trip");
  const visitingMap = !!snapshot && !maps.some((map) => map.id === snapshot.map.id);
  const selectedPlace = snapshot?.places.find((place) => place.id === selectedId) ?? null;
  /** From a friend's city: it can be planned with, but only they can change it. */
  const theirs = selectedPlace?.linked?.mine === false;
  const keepable = !!snapshot && !!selectedPlace && canKeep(snapshot, selectedPlace, userId);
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

  const sheetFilterHeader = showMapChrome ? (
    <FilterBar
      snapshot={atlas!}
      filters={filters}
      onChange={changeFilters}
      filterSheetOpen={filterSheetOpen}
      onFilterSheetOpenChange={setFilterSheetOpen}
      onAskAi={() => void askAi({ visiting: visitingMap })}
    />
  ) : null;

  const sheetCloseBar =
    showMapChrome && sheetIndex >= 1 ? (
      <View style={styles.sheetCloseRow}>
        <CloseHitTarget
          onPress={() => snapSheet(0)}
          textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 }}
        />
      </View>
    ) : null;

  const sheetBodyHeader =
    showMapChrome && snapshot ? (
      <SheetBodyHeader
        snapshot={snapshot}
        members={collab.members}
        journalTab={journalTab}
        journalOptions={journalOptions}
        onJournalTab={(id) => setTab(id)}
        onPeople={() => setPeopleOpen(true)}
        onShowList={() => openMenu(snapshot.map.kind === "trip" ? "trips" : "local")}
        onDeleteMap={
          collab.role === "owner" && !snapshot.map.isEverywhere
            ? () => {
                if (!mutations || !user) return;
                void applyMutation(mutations.deleteMap(snapshot.map.id));
              }
            : undefined
        }
        sheetFull={sheetIndex >= 1}
        deleting={mutating}
      />
    ) : null;

  const mapView: AtlasView = snapshot?.map.kind === "trip" ? "trips" : "local";
  const menuView = mapListOpen || view === "discover" || !snapshot ? view : mapView;
  const sheetMenu = <SheetMenu value={menuView} inside={!mapListOpen && view !== "discover" && snapshot !== null} onChange={openMenu} onProfile={openProfile} />;

  const sharedMap = (collab.members.length > 1) || (snapshot?.map.memberCount ?? 1) > 1;

  return (
    <IconModeProvider mode={iconMode}>
      <GestureHandlerRootView style={styles.flex}>
        <View
          style={[styles.flex, { backgroundColor: theme.bg }]}
          onLayout={(event) => setScreenHeight(Math.round(event.nativeEvent.layout.height))}
        >

        {view === "trips" && !snapshot ? (
          <View style={[styles.emptyTrips, { flex: 1, paddingTop: 24 + insets.top }]}>
            <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: 20 }}>No trips yet</Text>
            <Text style={{ color: theme.muted, textAlign: "center", marginTop: 8, fontFamily: "System" }}>
              Plan a route with stops and dates. Stay pins are added when we can geocode your hotels.
            </Text>
            <Pressable onPress={() => setTripOpen(true)} style={[styles.primaryBtn, { backgroundColor: theme.accent, marginTop: 16 }]}>
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Plan a trip</Text>
            </Pressable>
            <Pressable onPress={() => setView("local")} accessibilityRole="button" style={styles.backLink}>
              <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Back to your cities</Text>
            </Pressable>
            {tripMaps.length > 0 ? (
              <ScrollView style={{ marginTop: 24, alignSelf: "stretch" }}>
                {tripMaps.map((map) => (
                  <Pressable
                    key={map.id}
                    onPress={() => void loadMap(map.id, maps.length)}
                    style={[styles.tripRow, { borderBottomColor: theme.hairline }]}
                  >
                    <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{map.title}</Text>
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
              key={snapshot!.map.id}
              ref={mapRef}
              places={shown}
              newIds={newIds}
              allPlaces={snapshot!.places}
              lists={snapshot!.lists}
              mapMeta={snapshot!.map}
              peoplePins={collab.pins}
              centerLat={snapshot!.map.centerLat}
              centerLng={snapshot!.map.centerLng}
              selectedId={selectedId}
              selectedPersonId={selectedPersonId}
              startAt={[openCity, hereStart].find((start) => start?.mapId === snapshot!.map.id) ?? null}
              draftPin={draftPin}
              tripDays={snapshot!.days}
              tripStops={snapshot!.stops}
              interactionEnabled={!legendCaptured}
              coveredTop={insets.top + WORDMARK_ROW_HEIGHT}
              coveredBottom={CLOSED_SHEET_HEIGHT}
              onWayBack={setWay}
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
            />
            {snapshot!.map.kind === "trip" ? <RouteBar map={snapshot!.map} /> : null}
            <SafeAreaView edges={["top"]} style={styles.mapOverlayTop} pointerEvents="box-none">
              <View style={styles.mapOverlayRow}>
                <View style={[styles.wordmarkCard, { backgroundColor: theme.bg }]}>
                  <ViaMxLogo variant="horizontal" height={28} />
                </View>
                <View style={[styles.mapOverlayActions, sheetIndex >= 1 && styles.hidden]}>
                  <MapMenuButton open={mapMenuOpen} live={collab.mode !== "off"} onPress={() => setMapMenuOpen(true)} />
                </View>
              </View>
            </SafeAreaView>
            {(legendOpen || mapMenuOpen) && sheetIndex < 1 ? (
              <Pressable
                style={[StyleSheet.absoluteFill, styles.legendBackdrop]}
                onPressIn={legendOpen ? closeLegend : undefined}
                onPress={legendOpen ? closeLegend : () => setMapMenuOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={legendOpen ? "Close map key" : "Close map menu"}
              />
            ) : null}
            {mapMenuOpen && sheetIndex < 1 ? (
              <View style={[styles.mapMenu, { top: insets.top + WORDMARK_ROW_HEIGHT }]}>
                <MapMenu
                  members={snapshot!.map.isEverywhere ? null : collab.members}
                  canInvite={collab.role === "owner"}
                  shared={sharedMap}
                  mode={collab.mode}
                  pingBusy={collab.busy}
                  onPeople={() => fromMapMenu(() => setPeopleOpen(true))}
                  onPing={() => fromMapMenu(() => void collab.ping())}
                  onShowAll={() => fromMapMenu(() => mapRef.current?.fitAll())}
                />
              </View>
            ) : null}
            <Animated.View style={[styles.legendSlot, mapLegendStyle, sheetIndex >= 1 && styles.hidden]} pointerEvents="box-none">
              <MapLegend
                places={snapshot!.places}
                lists={snapshot!.lists}
                countryCode={mapEmojiContext(snapshot!.map).countryCode}
                searches={searches}
                filters={filters}
                onChange={changeFilters}
                open={legendOpen}
                onOpenChange={setLegendOpen}
                maxPanelHeight={legendScrollMaxHeight}
                onCaptureChange={setLegendCaptured}
              />
            </Animated.View>
            <Animated.View style={mapRailStyle} pointerEvents="box-none">
              <MapControlRail
                tucked={sheetIndex >= 1}
                preferredAi={profile?.preferredAi ?? null}
                onAskAi={() => {
                  if (!snapshot?.map) return;
                  void askAi({ visiting: visitingMap });
                }}
                way={way}
                onLocate={() => mapRef.current?.locateUser()}
              />
            </Animated.View>
          </View>
        ) : null}

        {view === "local" && !snapshot && !maps.some((map) => map.kind === "hometown") ? (
          <View style={[styles.emptyTrips, { paddingTop: 24 + insets.top }]}>
            <Text style={{ color: theme.muted, fontFamily: "System", textAlign: "center" }}>
              No cities yet. Start with where you are.
            </Text>
            <Pressable
              onPress={() => void openCurrentLocation()}
              accessibilityRole="button"
              style={[styles.primaryBtn, { backgroundColor: theme.accent, marginTop: 16 }]}
            >
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Use my current location</Text>
            </Pressable>
          </View>
        ) : null}

        {mutationError ? (
          <Text style={[styles.mutationError, { color: theme.accent, fontFamily: "System" }]} accessibilityLiveRegion="polite">
            {mutationError}
          </Text>
        ) : null}

        {view === "discover" && !snapshot ? (
          <SafeAreaView edges={["top"]} style={styles.mapOverlayTop} pointerEvents="none">
            <View style={styles.mapOverlayRow}>
              <View style={[styles.wordmarkCard, { backgroundColor: theme.bg }]}>
                <ViaMxLogo variant="horizontal" height={28} />
              </View>
            </View>
          </SafeAreaView>
        ) : null}

        <BottomSheet
          // Grouped by default, which hides every button inside from VoiceOver.
          accessible={false}
          containerStyle={styles.sheetLayer}
          ref={bottomSheetRef}
          index={0}
          snapPoints={snapPoints}
          enableDynamicSizing={false}
          animatedPosition={animatedPosition}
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
            <BottomSheetScrollView keyboardShouldPersistTaps="handled">
              {sheetCloseBar}
              {sheetMenu}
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
          ) : mapListOpen ? (
            <View style={styles.sheet}>
              {sheetCloseBar}
              {sheetMenu}
              <MapList
                kind={view === "trips" ? "trips" : "cities"}
                maps={maps}
                points={placePoints}
                currentId={snapshot?.map.id ?? null}
                openingId={openingId}
                hereId={hereId}
                savedCities={savedCities}
                onSelectCity={(city) => {
                  setOpenCity(city);
                  void selectMap(city.mapId, maps);
                }}
                onSelect={(id) => {
                  setOpenCity(null);
                  void selectMap(id, maps);
                }}
                onOpenEverywhere={() => void openEverywhere()}
                onUseLocation={() => void openCurrentLocation()}
                onAddCity={({ name, region, lat, lng }) => void startLocalMap(name, { lat, lng }, region)}
                onNewTrip={() => setTripOpen(true)}
              />
            </View>
          ) : showMapChrome ? (
            selectedPlace ? (
              <>
                {sheetCloseBar}
                <BottomSheetScrollView keyboardShouldPersistTaps="handled">
                {sheetMenu}
                <PlaceCard
                  key={selectedPlace.id}
                  place={selectedPlace}
                  list={selectedList}
                  map={snapshot!.map}
                  sources={snapshot!.sources}
                  notes={snapshot!.notes}
                  noteLinks={snapshot!.noteLinks}
                  days={snapshot!.days}
                  stops={snapshot!.stops}
                  busy={mutating}
                  onBack={() => setSelectedId(null)}
                  onShowOnMap={() => showOnMap(selectedPlace.id)}
                  onToggleVisited={theirs ? undefined : () =>
                    void applyMutation(
                      mutations!.markVisited(selectedPlace.id, {
                        visited: !selectedPlace.visited,
                        visitedOn: selectedPlace.visitedOn,
                        personalNotes: selectedPlace.personalNotes,
                        isFavorite: selectedPlace.isFavorite,
                      }),
                    )
                  }
                  onToggleFavorite={theirs ? undefined : () =>
                    void applyMutation(
                      mutations!.markVisited(selectedPlace.id, {
                        visited: selectedPlace.visited,
                        isFavorite: !selectedPlace.isFavorite,
                        personalNotes: selectedPlace.personalNotes,
                      }),
                    )
                  }
                  onSavePlace={theirs ? undefined : (patch) =>
                    void applyMutation(
                      mutations!.updatePlace(selectedPlace.id, {
                        personalNotes: patch.personalNotes,
                        icon: patch.icon,
                        tags: patch.tags,
                        priceLevel: patch.priceLevel,
                        visitedOn: patch.visitedOn,
                      }),
                    )
                  }
                  onSaveComposition={theirs ? undefined : (composition) =>
                    void applyMutation(mutations!.updatePlace(selectedPlace.id, { composition }))
                  }
                  snapshot={snapshot!}
                  onPasteCommitted={selectedPlace.linked ? undefined : () => void reloadSnapshot()}
                  onFindMenu={
                    canEdit && !selectedPlace.linked
                      ? () =>
                          void askAi({
                            pendingLaunch: {
                              provider: profile?.preferredAi ?? "claude",
                              prompt: menuPrompt(selectedPlace, snapshot!.map.title),
                              summary: `Menu for ${selectedPlace.name}`,
                            },
                          })
                      : undefined
                  }
                  canKeep={keepable}
                  onShareMyNote={
                    canEdit && selectedPlace.sharesNotes !== undefined ? (share) => void applyMutation(mutations!.shareMyNote(selectedPlace.id, share)) : undefined
                  }
                  onShareNotes={
                    canEdit && selectedPlace.linked?.mine ? (share) => void applyMutation(mutations!.shareNotesOnTrip(selectedPlace.id, share)) : undefined
                  }
                  onDeletePlace={() => {
                    void (async () => {
                      await applyMutation(mutations!.deletePlace(selectedPlace.id));
                      setSelectedId(null);
                    })();
                  }}
                  onAddToDay={(dayId) => void applyMutation(mutations!.addItineraryStop(dayId, selectedPlace.id))}
                />
              </BottomSheetScrollView>
              </>
            ) : journalTab === "places" ? (
              <View style={styles.sheet}>
                {sheetCloseBar}
                {searching ? null : sheetMenu}
                {searching ? null : sheetBodyHeader}
                {searching ? null : sheetFilterHeader}
                <PlaceSearchBox
                  center={{ lat: snapshot!.map.centerLat, lng: snapshot!.map.centerLng }}
                  places={snapshot!.places}
                  lists={snapshot!.lists}
                  onSelect={selectPlace}
                  onChoose={openPlaceFromSearch}
                  onActive={setSearching}
                  savedOnly={snapshot!.map.isEverywhere}
                />
                <PlacesTab
                  key={snapshot!.map.id}
                  snapshot={atlas!}
                  filters={filters}
                  preferredAi={profile?.preferredAi ?? null}
                  busy={mutating}
                  canEdit={canEdit}
                  onSelect={selectPlace}
                  onCreateList={(input) =>
                    void applyMutation(
                      mutations!.createList({
                        mapId: snapshot!.map.id,
                        name: input.name,
                        emoji: input.emoji,
                        color: input.color,
                      }),
                    )
                  }
                  onUpdateList={(listId, patch) => void applyMutation(mutations!.updateList(listId, patch))}
                  onAskAi={(prompt, summary) => {
                    if (!snapshot?.map) return;
                    const provider = profile?.preferredAi ?? "claude";
                    void askAi({
                      visiting: visitingMap,
                      pendingLaunch: { provider, prompt, summary },
                    });
                  }}
                  onShare={collab.role === "owner" && !snapshot?.map.isEverywhere ? startShare : undefined}
                  savedNearby={<SavedNearby count={savedNearby.length} onOpen={() => setSavedOpen(true)} />}
                  shared={
                    collab.role === "owner" && !snapshot?.map.isEverywhere ? (
                      <MyShares key={sharesKey} mapId={snapshot!.map.id} mapTitle={snapshot!.map.title} onEdit={editShare} />
                    ) : null
                  }
                />
              </View>
            ) : (
              <>
                {sheetCloseBar}
                <BottomSheetScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.sheetBody}>
                {searching ? null : sheetMenu}
                {searching ? null : sheetBodyHeader}
                {searching ? null : sheetFilterHeader}
                <PlaceSearchBox
                  center={{ lat: snapshot!.map.centerLat, lng: snapshot!.map.centerLng }}
                  places={snapshot!.places}
                  lists={snapshot!.lists}
                  onSelect={selectPlace}
                  onChoose={openPlaceFromSearch}
                  onActive={setSearching}
                  savedOnly={snapshot!.map.isEverywhere}
                />
                {journalTab === "days" ? (
                  <DaysTab
                    snapshot={snapshot!}
                    busy={mutating}
                    onSelectPlace={selectPlace}
                    onAddDay={() => {
                      const dayNumber = snapshot!.days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;
                      void applyMutation(mutations!.upsertTripDay(snapshot!.map.id, { dayNumber, title: `Day ${dayNumber}` }));
                    }}
                    onAddStop={(dayId, placeId, timeLabel) =>
                      void applyMutation(mutations!.addItineraryStop(dayId, placeId, { timeLabel }))
                    }
                    onDeleteDay={(dayId) => void applyMutation(mutations!.deleteTripDay(dayId))}
                    onRemoveStop={(stopId) => void applyMutation(mutations!.removeItineraryStop(stopId))}
                    onReorderStop={(dayId, ordered) => void applyMutation(mutations!.reorderItineraryStops(dayId, ordered))}
                    onUpdateStop={(stopId, patch) => void applyMutation(mutations!.updateStopPlan(stopId, patch))}
                  />
                ) : null}
                {journalTab === "today" && snapshot!.map.kind === "trip" ? (
                  <TodayTab
                    snapshot={snapshot!}
                    busy={mutating}
                    canEdit={canEdit}
                    onSelectPlace={selectPlace}
                    onShare={() => setPeopleOpen(true)}
                    onMarkVisited={(placeId, visitedOn) =>
                      void applyMutation(
                        mutations!.markVisited(placeId, {
                          visited: true,
                          visitedOn,
                        }),
                      )
                    }
                  />
                ) : null}
                {journalTab === "plan" ? <SavedNearby count={savedNearby.length} onOpen={() => setSavedOpen(true)} /> : null}
                {journalTab === "plan" && snapshot!.map.kind === "trip" ? (
                  <PlanTab
                    snapshot={snapshot!}
                    busy={mutating}
                    planDayId={planDayId}
                    canEdit={canEdit}
                    onDay={setPlanDayId}
                    onReload={() => void reloadSnapshot()}
                    onSelectPlace={selectPlace}
                    onReorderStop={async (dayId, ordered) => {
                      await applyMutation(mutations!.reorderItineraryStops(dayId, ordered));
                    }}
                    onMoveStopToDay={async (stopId, targetDayId, confirmDuplicate) => {
                      await applyMutation(mutations!.moveStopToDay(stopId, targetDayId, confirmDuplicate));
                    }}
                    onAddStop={async (dayId, placeId, confirmDuplicate) => {
                      await applyMutation(
                        mutations!.addItineraryStop(dayId, placeId, { confirmDuplicate: confirmDuplicate }),
                      );
                      try {
                        await refreshPlanLegs(snapshot!.map.id, dayId);
                        await reloadSnapshot();
                      } catch (error) {
                        setMutationError(error instanceof Error ? error.message : "Could not refresh travel times.");
                      }
                    }}
                    onRemoveStop={async (stopId) => {
                      await applyMutation(mutations!.removeItineraryStop(stopId));
                    }}
                    onUpdateStop={async (stopId, patch) => {
                      await applyMutation(mutations!.updateStopPlan(stopId, patch));
                    }}
                  />
                ) : null}
                {journalTab === "visited" && stats ? <VisitedTab snapshot={snapshot!} stats={stats} onSelect={selectPlace} /> : null}
              </BottomSheetScrollView>
              </>
            )
          ) : (
            <View style={styles.emptySheet}>{sheetMenu}</View>
          )}
        </BottomSheet>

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
                  let listId = input.listId;
                  if (listId === "new" && input.newListName) {
                    const created = await mutations.createList({
                      mapId: snapshot.map.id,
                      name: input.newListName,
                      emoji: "pin",
                      color: LIST_COLORS[snapshot.lists.length % LIST_COLORS.length]?.value ?? LIST_COLORS[0]!.value,
                    });
                    if (!created.ok) {
                      setMutationError(created.error);
                      return;
                    }
                    setSnapshot(created.data);
                    listId = created.data.lists[created.data.lists.length - 1]?.id ?? "";
                  }
                  if (!listId || listId === "new") return;
                  await applyMutation(
                    mutations.addPlace({
                      listId,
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
              onClose={() => setPasteLinkOpen(false)}
              onCommitted={() => void reloadSnapshot()}
            />
          </>
        ) : null}

        {savedOpen && mutations && savedNearby.length > 0 ? (
          <SavedPlacesSheet
            places={savedNearby}
            onClose={() => setSavedOpen(false)}
            onAdd={(ids) => {
              setSavedOpen(false);
              void applyMutation(mutations.addSavedPlaces(ids));
            }}
          />
        ) : null}
        {sharing && snapshot?.map.id === sharing.draft.mapId ? (
          <ShareSheet
            key={sharing.draft.id ?? "new"}
            start={sharing.draft}
            updatedAt={sharing.updatedAt}
            places={snapshot.places.filter((place) => !place.linked)}
            lists={ownLists(snapshot.lists)}
            onClose={() => setSharing(null)}
            onChanged={() => setSharesKey((key) => key + 1)}
          />
        ) : null}
        <PeopleSheet
          visible={peopleOpen}
          mapId={mapId}
          map={snapshot?.map ?? null}
          userId={user?.id ?? null}
          role={collab.role}
          members={collab.members}
          mode={collab.mode}
          note={collab.note}
          status={collab.status ?? mutationError}
          busy={collab.busy}
          shareBusy={mutating}
          onClose={() => setPeopleOpen(false)}
          onNote={collab.setNote}
          onMode={(next) => void collab.chooseMode(next)}
          onPing={() => void collab.ping()}
          onRemove={(userId) => void collab.removePerson(userId)}
          onShareSave={(isPublic, scope) => {
            if (!mutations || !snapshot) return;
            void applyMutation(mutations.shareMap(snapshot.map.id, isPublic, scope));
          }}
        />

        {selectedPerson ? <PersonCard pin={selectedPerson} onClose={() => setSelectedPersonId(null)} /> : null}

        {user ? (
          <>
            <TasteSurvey
              visible={tasteOpen}
              userId={user.id}
              initialCity={maps.find(isCity)?.destination ?? ""}
              profile={profile ?? emptyProfile()}
              onSignOut={() => void signOut()}
              onClose={() => setTasteOpen(false)}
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
                  setMapListOpen(false);
                  setSnapshot(next);
                  activeMapIdRef.current = next.map.id;
                  setActiveMapId(next.map.id);
                  setStats(statsForSnapshot(next, loadedMaps.length));
                  setTab("plan");
                  setNewTripId(next.map.id);
                })();
              }}
            />
          </>
        ) : null}

        <ConnectAiSheet
          visible={connectOpen}
          onClose={() => setConnectOpen(false)}
          onPick={(provider) => {
            applyPreferredAi(provider);
            void askAi({ connect: provider });
          }}
        />
        </View>
      </GestureHandlerRootView>
    </IconModeProvider>
  );
}

const WORDMARK_ROW_HEIGHT = 52;
const CLOSED_SHEET_HEIGHT = 120;
/** The map key button and the space around it. */
const MAP_KEY_WIDTH = 64;
const NO_PLACES: PlaceRecord[] = [];
/** How long, and how often, the map is checked for new places after Ask AI closes. */
const AI_CATCH_UP_MS = 5 * 60 * 1000;
const AI_CATCH_UP_EVERY_MS = 20 * 1000;

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hidden: { display: "none" },
  // Above the floating map buttons, so they sit behind the sheet when it is swiped up.
  sheetLayer: { zIndex: 30 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  mapArea: { flex: 1, minHeight: 200 },
  mapOverlayTop: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 20, paddingHorizontal: 12 },
  mapOverlayRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  wordmarkCard: {
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
  mapOverlayActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  /** Over the map and its buttons, under the open key: a touch outside the key only closes it. */
  legendBackdrop: { zIndex: 45 },
  mapMenu: { position: "absolute", right: 12, zIndex: 46, elevation: 6 },
  legendSlot: { position: "absolute", left: 12, zIndex: 46, elevation: 6, maxWidth: "72%" },
  sheetCloseRow: { alignItems: "flex-end", paddingHorizontal: 12, paddingTop: 4, zIndex: 2 },
  sheet: { flex: 1 },
  sheetBody: { paddingBottom: 24 },
  mutationError: { paddingHorizontal: 16, paddingVertical: 6, fontSize: 14 },
  emptyTrips: { padding: 24, alignItems: "center" },
  emptySheet: { paddingTop: 8 },
  backLink: { minHeight: 44, justifyContent: "center", marginTop: 8 },
  primaryBtn: { borderRadius: 2, paddingHorizontal: 20, paddingVertical: 12 },
  tripRow: { paddingVertical: 12, borderBottomWidth: 1, width: "100%" },
  handle: { alignItems: "center", paddingVertical: 10 },
  handleBar: { width: 40, height: 4, borderRadius: 2 },
});
