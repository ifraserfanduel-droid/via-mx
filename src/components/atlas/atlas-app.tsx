"use client";

import { canKeep, ownLists, usedOnTripsText } from "@via-mx/shared/domain/trip-places";
import { suggestShareTitle, type MapShare, type ShareDraft } from "@via-mx/shared/domain/shares";
import { EVERYWHERE, isCity } from "@via-mx/shared/domain/filing";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { AskAi } from "@/components/atlas/ask-ai";
import { DeleteAccountButton } from "@/components/auth/delete-account-button";
import { LegalLinks } from "@/components/legal/legal-links";
import { BottomSheet, type SheetSnap } from "@/components/atlas/bottom-sheet";
import { DaysPanel } from "@/components/atlas/days-panel";
import { DiscoverPanel } from "@/components/atlas/discover-panel";
import { ConnectDialog } from "@/components/atlas/dialogs";
import { FilterBar } from "@/components/atlas/filter-bar";
import { MapControlRail } from "@/components/atlas/map-control-rail";
import { PeopleButton, PeopleSheet } from "@/components/atlas/people-sheet";
import { useTripCollab } from "@/components/atlas/use-trip-collab";
import { PersonCard } from "@/components/map/person-pin";
import { initials } from "@/lib/collab/model";
import { AddFromMap, type MapPick } from "@/components/atlas/add-from-map";
import { PlaceCard } from "@/components/atlas/place-card";
import { DeletedDialog } from "@/components/atlas/deleted-dialog";
import { ImportDialog } from "@/components/atlas/import-dialog";
import { PostPlaces } from "@/components/atlas/post-places";
import { PlaceSearchBox } from "@/components/atlas/place-search-box";
import { MyShares } from "@/components/atlas/my-shares";
import { PlacesPanel } from "@/components/atlas/places-panel";
import { ShareDialog } from "@/components/atlas/share-dialog";
import { PlanPanel } from "@/components/atlas/plan-panel";
import { SavedNearby, SavedPlacesDialog, useSavedNearby } from "@/components/atlas/saved-places";
import { TodayPanel } from "@/components/atlas/today-panel";
import { TasteSurvey } from "@/components/atlas/taste-survey";
import { EditRoute, TripSurvey } from "@/components/atlas/trip-survey";
import { TripHandoff } from "@/components/atlas/trip-handoff";
import { RouteBar } from "@/components/atlas/route-bar";
import { VisitedPanel } from "@/components/atlas/visited-panel";
import { Onboarding } from "@/components/onboarding/onboarding";
import { StoredIcon } from "@/components/icons/icon";
import { applyIconMode } from "@/lib/icons/mode";
import { MapCanvas } from "@/components/map/map-canvas";
import { mapEmojiContext } from "@/lib/places/locale";
import { Button, Field, Modal, NavTab, Wordmark, controlClass } from "@/components/ui";
import {
  addPlaceAction,
  addPlaceSourceAction,
  createListAction,
  createMapAction,
  openEverywhereAction,
  deleteMapAction,
  tripsUsingAction,
  loadMapAction,
  lookupPlaceAction,
  nearbyPlaceAction,
  updatePlaceAction,
  type ActionResult,
} from "@/lib/actions/atlas";
import { signOutAction } from "@/lib/actions/auth";
import { emptyFilters, visiblePlaces, type FilterContext, type MapFilters } from "@/lib/domain/filters";
import { useNewPlaces } from "@/lib/maps/use-new-places";
import { useSearches } from "@/lib/maps/use-searches";
import { guessPlatform, type AiPlatformId } from "@/lib/ai/platforms";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import type { CollabMember } from "@/lib/collab/model";
import { LIST_COLORS } from "@/lib/demo/constants";
import { demoMapPois } from "@/lib/demo/catalog";
import type { AtlasBundle, AtlasSnapshot, BootPayload, ClientMap, OwnerStats, PlaceRecord, PlaceSearchResult, SourceDraft, UserProfile } from "@/lib/domain/types";
import { choosePlanDay, tripTodayIso } from "@/lib/plan/dates";
import { planMapRoute } from "@/lib/plan/map-route";
import { suggestedIcon } from "@/lib/places/composition";
import type { MapPlaceFocus } from "@/lib/maps/focus";
import { hasTripRoute, routable, routePoints, type MapRoute } from "@/lib/trips/route";

type Dialog = "share" | "connect" | "account" | "new" | "post" | "import" | "deleted" | "saved" | null;
type Tab = "places" | "days" | "plan" | "today" | "visited";
type AtlasView = "local" | "trips" | "discover";

/** Off until the import has been tried with a real Google Takeout file. */
const SHOWS_IMPORT = false;

export function AtlasApp({
  boot,
  startOnPaste = false,
  connectedClient = null,
  initialMapId = null,
}: {
  boot: BootPayload;
  startOnPaste?: boolean;
  connectedClient?: string | null;
  initialMapId?: string | null;
}) {
  const [maps, setMaps] = useState(boot.maps);
  const [snapshot, setSnapshot] = useState(boot.snapshot);
  const [stats, setStats] = useState(boot.stats);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filters, setFilters] = useState<MapFilters>(emptyFilters);
  /** Goes up each time the map should move to the filtered places. */
  const [fitCount, setFitCount] = useState(0);
  const [filteredMapId, setFilteredMapId] = useState(snapshot?.map.id);
  if (filteredMapId !== snapshot?.map.id) {
    setFilteredMapId(snapshot?.map.id);
    setFilters(emptyFilters);
  }
  const [tab, setTab] = useState<Tab>("places");
  const [planDayId, setPlanDayId] = useState("");
  const [sharing, setSharing] = useState<{ draft: ShareDraft; updatedAt: string | null } | null>(null);
  const [sharesKey, setSharesKey] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(startOnPaste ? "connect" : null);
  const [view, setView] = useState<AtlasView>("local");
  const [profile, setProfile] = useState<UserProfile>(boot.profile);

  useEffect(() => {
    if (boot.mode === "supabase") applyIconMode(profile.iconMode);
  }, [boot.mode, profile.iconMode]);
  const [tasteOpen, setTasteOpen] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(boot.setup !== null && !startOnPaste);
  /** Where setup ended, so the new map opens on the person. */
  const [startAt, setStartAt] = useState<{ mapId: string; lat: number; lng: number } | null>(null);
  const [tasteMode, setTasteMode] = useState<"onboarding" | "edit">("onboarding");
  function openProfile(mode: "onboarding" | "edit") {
    setTasteMode(mode);
    setTasteOpen(true);
  }
  const [tripOpen, setTripOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [routeFocus, setRouteFocus] = useState("all");
  const [handoffMapId, setHandoffMapId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetSnap>("peek");
  const [pick, setPick] = useState<MapPick | null>(null);
  const [quietId, setQuietId] = useState<string | null>(null);
  const [mapFocus, setMapFocus] = useState<MapPlaceFocus | null>(null);
  const [pending, startTransition] = useTransition();
  const [activityTick, setActivityTick] = useState(0);
  const [askOpen, setAskOpen] = useState(false);
  const activeMapId = snapshot?.map.id ?? null;
  const everywhereOpen = snapshot?.map.isEverywhere ?? false;
  const collab = useTripCollab(activeMapId);
  const [personId, setPersonId] = useState<string | null>(null);
  const authors = Object.fromEntries(collab.members.map((member) => [member.userId, member.displayName]));
  const selectedPerson = collab.pins.find((pin) => pin.userId === personId) ?? null;
  const shared = (snapshot?.map.memberCount ?? collab.members.length) > 1;

  useEffect(() => {
    if (!initialMapId) return;
    let cancel = false;
    void loadMapAction(initialMapId).then((result) => {
      if (cancel || !result.ok) return;
      setSnapshot(result.data);
      setView(result.data.map.kind === "hometown" ? "local" : "trips");
      setSelectedId(null);
    });
    return () => {
      cancel = true;
    };
  }, [initialMapId]);

  useEffect(() => {
    if (!activeMapId) return;
    let cancel = false;
    async function refreshMap() {
      if (document.visibilityState === "hidden") return;
      const result = await loadMapAction(activeMapId as string);
      if (cancel || !result.ok) return;
      setSnapshot((current) => (current?.map.id === activeMapId ? result.data : current));
      setActivityTick((value) => value + 1);
    }
    const onFocus = () => void refreshMap();
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshMap();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    // Everywhere reads every map you have, so it waits until you come back to the page.
    const timer = everywhereOpen ? undefined : window.setInterval(() => void refreshMap(), 15000);
    const stop = subscribeMapChanges(activeMapId, () => void refreshMap());
    return () => {
      cancel = true;
      window.clearInterval(timer);
      stop();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [activeMapId, everywhereOpen]);

  function apply(data: AtlasBundle, selectId?: string) {
    setSnapshot(data.snapshot);
    setMaps(data.maps);
    setStats(data.stats);
    setSelectedId((current) => {
      const next = selectId ?? current;
      return next && data.snapshot.places.some((place) => place.id === next) ? next : null;
    });
  }

  function commit(result: Promise<ActionResult<AtlasBundle | null>>) {
    startTransition(async () => {
      const resolved = await result;
      if (!resolved.ok) {
        setError(resolved.error);
        return;
      }
      setError(null);
      if (resolved.data) apply(resolved.data);
      else {
        setSnapshot(null);
        setMaps([]);
        setStats({ maps: 0, cities: 0, places: 0, visited: 0, favorites: 0 });
        setSelectedId(null);
      }
    });
  }

  function openEverywhere() {
    setFilters(emptyFilters);
    setTab("places");
    setSelectedId(null);
    setView("local");
    commit(openEverywhereAction());
  }

  function openMap(mapId: string) {
    if (mapId === EVERYWHERE) return openEverywhere();
    setDialog((open) => (open === "saved" ? null : open));
    setRouteFocus("all");
    setIdeasOpen(false);
    setHandoffMapId(null);
    setMapFocus(null);
    setPick(null);
    setQuietId(null);
    const chosen = maps.find((map) => map.id === mapId);
    if (chosen) setView(chosen.kind === "hometown" ? "local" : "trips");
    startTransition(async () => {
      const result = await loadMapAction(mapId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setError(null);
      setSnapshot(result.data);
      setSelectedId(null);
      setFilters(emptyFilters);
      setTab("places");
    });
  }

  const youId = collab.members.find((member) => member.isYou)?.userId ?? null;
  const viewer = collab.pins.find((pin) => pin.userId === youId) ?? null;

  function showOnMap(placeId: string) {
    const place = snapshot?.places.find((item) => item.id === placeId);
    if (!place) return;
    setSelectedId(place.id);
    setPersonId(null);
    setSheet("peek");
    setMapFocus({
      nonce: Date.now(),
      placeId: place.id,
      name: place.name,
      lat: place.lat,
      lng: place.lng,
    });
  }

  function selectPlace(id: string) {
    setPick(null);
    setQuietId(null);
    setSelectedId(id);
    setPersonId(null);
    setSheet("full");
  }

  function openPlace(placeId: string) {
    setSelectedId(null);
    setPersonId(null);
    setSheet("full");
    setPick({ status: "loading", label: "Looking up this place", point: null });
    startTransition(async () => {
      const result = await lookupPlaceAction(placeId);
      if (!result.ok) {
        setPick({ status: "error", message: result.error, point: null });
        setError(result.error);
        return;
      }
      setError(null);
      setPick({ status: "ready", place: result.data.place, photos: result.data.photos, point: null });
    });
  }

  function openPoint(point: { lat: number; lng: number }) {
    setSelectedId(null);
    setPersonId(null);
    setSheet("full");
    setPick({ status: "loading", label: "Add this spot", point });
    startTransition(async () => {
      const result = await nearbyPlaceAction(point);
      if (!result.ok) {
        setPick({ status: "error", message: result.error, point });
        setError(result.error);
        return;
      }
      setError(null);
      setPick({ status: "ready", place: result.data.place, photos: result.data.photos, point });
    });
  }

  function savePick(input: { listId: string; notes: string; newListName: string; sources?: SourceDraft[] }) {
    if (!snapshot || pick?.status !== "ready") return;
    const current = snapshot;
    const ready = pick;
    startTransition(async () => {
      let listId = input.listId;
      let places = current.places;
      if (listId === "new") {
        const created = await createListAction({
          mapId: current.map.id,
          name: input.newListName.trim(),
          emoji: "pin",
          color: LIST_COLORS[current.lists.length % LIST_COLORS.length]?.value ?? LIST_COLORS[0].value,
        });
        if (!created.ok) {
          setError(created.error);
          return;
        }
        const previous = new Set(current.lists.map((list) => list.id));
        const fresh = created.data.snapshot.lists.find((list) => !previous.has(list.id));
        if (!fresh) {
          setError("Could not create that list.");
          return;
        }
        apply(created.data);
        listId = fresh.id;
        places = created.data.snapshot.places;
      }
      const existing = matchSavedPlace(places, ready.place);
      if (existing) {
        const notes = input.notes.trim();
        const moved = await updatePlaceAction(current.map.id, existing.id, {
          listId,
          ...(notes ? { personalNotes: notes } : {}),
        });
        if (!moved.ok) {
          setError(moved.error);
          return;
        }
        if (input.sources?.length) {
          const sourced = await addPlaceSourceAction(current.map.id, existing.id, input.sources, notes || null);
          if (!sourced.ok) {
            setError(sourced.error);
            return;
          }
          apply(sourced.data, existing.id);
        } else {
          apply(moved.data, existing.id);
        }
        setError(null);
        setQuietId(existing.id);
        setPick(null);
        return;
      }
      const googlePlaceId = ready.place.googlePlaceId.startsWith("geo:") ? null : ready.place.googlePlaceId;
      const added = await addPlaceAction(current.map.id, {
        listId,
        googlePlaceId,
        name: ready.place.name,
        address: ready.place.address,
        lat: ready.place.lat,
        lng: ready.place.lng,
        rating: ready.place.rating,
        userRatingsTotal: ready.place.userRatingsTotal,
        priceLevel: ready.place.priceLevel,
        weekdayHours: ready.place.weekdayHours,
        openNow: ready.place.openNow,
        website: ready.place.website,
        phone: ready.place.phone,
        googleMapsUrl: ready.place.googleMapsUrl,
        personalNotes: input.notes.trim() || null,
        sources: input.sources,
        icon: suggestedIcon({
          name: ready.place.name,
          tags: ready.place.types,
          signals: {
            primaryType: ready.place.primaryType,
            types: ready.place.source === "google" ? ready.place.types : [],
            servesVegetarianFood: ready.place.servesVegetarianFood,
            servesBeer: ready.place.servesBeer,
            servesWine: ready.place.servesWine,
            servesBreakfast: ready.place.servesBreakfast,
            servesLunch: ready.place.servesLunch,
            servesDinner: ready.place.servesDinner,
            servesBrunch: ready.place.servesBrunch,
            servesCocktails: ready.place.servesCocktails,
          },
        }),
        tags: ready.place.types,
        primaryType: ready.place.primaryType,
        servesBeer: ready.place.servesBeer,
        servesWine: ready.place.servesWine,
        servesBreakfast: ready.place.servesBreakfast,
        servesLunch: ready.place.servesLunch,
        servesDinner: ready.place.servesDinner,
        servesBrunch: ready.place.servesBrunch,
        servesVegetarianFood: ready.place.servesVegetarianFood,
        servesCocktails: ready.place.servesCocktails,
        photoRefs: ready.photos,
      });
      if (!added.ok) {
        setError(added.error);
        return;
      }
      const createdPlace = newestMatch(added.data.snapshot.places, ready.place, googlePlaceId);
      setError(null);
      if (createdPlace) setQuietId(createdPlace.id);
      apply(added.data, createdPlace?.id);
      setPick(null);
    });
  }

  const canEdit = snapshot != null && snapshot.map.accessRole !== "viewer";
  // On the world map a place is added from a post or an import, which put it on the right city.
  const canAdd = canEdit && !snapshot.map.isEverywhere;
  const nearby = useSavedNearby(snapshot, canAdd);
  const savedPick =
    snapshot && pick?.status === "ready" ? matchSavedPlace(snapshot.places, pick.place) : null;
  const mapPois = useMemo(() => {
    if (!snapshot || boot.mapsKey || snapshot.map.accessRole === "viewer") return [];
    const savedIds = new Set(snapshot.places.flatMap((place) => (place.googlePlaceId ? [place.googlePlaceId] : [])));
    return demoMapPois({ lat: snapshot.map.centerLat, lng: snapshot.map.centerLng }, savedIds);
  }, [snapshot, boot.mapsKey]);

  const selected = snapshot?.places.find((place) => place.id === selectedId) ?? null;
  const newIds = useNewPlaces(snapshot?.places ?? NO_PLACES, selectedId);
  const searches = useSearches(snapshot, activityTick);
  const atlas = useMemo(() => (snapshot ? { ...snapshot, newIds, searches } : null), [snapshot, newIds, searches]);
  const shown = atlas ? visiblePlaces(atlas, filters) : [];

  /** Choosing New or a search also moves the map to its places. */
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

  function changeFilters(next: MapFilters) {
    setFilters(next);
    const choseNew = next.onlyNew && !filters.onlyNew;
    const choseSearch = next.searches.length > 0 && next.searches !== filters.searches;
    if (atlas && (choseNew || choseSearch) && visiblePlaces(atlas, next).length > 0) setFitCount((value) => value + 1);
  }

  const tripRoute = useMemo<MapRoute | null>(() => {
    if (!snapshot || !hasTripRoute(snapshot.map)) return null;
    const points = routePoints(snapshot.map.tripBrief);
    const focused = routeFocus === "all" ? null : points.find((item) => item.key === routeFocus);
    return {
      line: routable(points),
      markers: points.flatMap((point) =>
        point.lat == null || point.lng == null
          ? []
          : [
              {
                key: point.key,
                name: point.name,
                lat: point.lat,
                lng: point.lng,
                label: point.kind === "arrive" || point.kind === "depart" ? "" : String(point.index ?? ""),
                glyph: point.kind === "arrive" ? "plane" : point.kind === "depart" ? "home" : null,
              },
            ],
      ),
      focus: focused?.lat != null && focused.lng != null ? { lat: focused.lat, lng: focused.lng } : null,
      focusKey: routeFocus,
    };
  }, [snapshot, routeFocus]);

  const showingPlan = (tab === "plan" || tab === "today") && snapshot?.map.kind === "trip";
  const planOverlay = useMemo(() => {
    if (!snapshot || !showingPlan) return null;
    const active =
      tab === "today"
        ? choosePlanDay(snapshot.days, tripTodayIso(snapshot.map.centerLng)).day?.id ?? "all"
        : planDayId === "all"
          ? "all"
          : snapshot.days.some((day) => day.id === planDayId)
            ? planDayId
            : snapshot.days[0]?.id ?? "all";
    return planMapRoute({
      days: snapshot.days,
      stops: snapshot.stops,
      places: snapshot.places,
      activeDayId: active,
    });
  }, [snapshot, showingPlan, tab, planDayId]);
  const mapRoute = planOverlay && planOverlay.route.line.length >= 2 ? planOverlay.route : tripRoute;

  if (needsSetup && boot.setup) {
    return (
      <Onboarding
        profile={profile}
        suggestedName={boot.setup.suggestedName}
        termsAccepted={boot.setup.termsAccepted}
        onFinished={({ profile: saved, bundle }, openAt) => {
          setProfile(saved);
          setNeedsSetup(false);
          // Someone who followed a link to a trip still opens that trip.
          if (initialMapId) {
            setMaps(bundle.maps);
            setStats(bundle.stats);
            return;
          }
          apply(bundle);
          setView("local");
          setStartAt({ mapId: bundle.snapshot.map.id, ...openAt });
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh flex-col" data-demo-key={boot.demoKey ?? ""}>
      {boot.missing.length > 0 ? <SetupBanner missing={boot.missing} mode={boot.mode} /> : null}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="hidden min-h-0 w-[420px] shrink-0 border-r border-line lg:flex lg:flex-col">
          <Journal
            boot={boot}
            maps={maps}
            snapshot={atlas}
            authors={authors}
            members={collab.members}
            stats={stats}
            view={view}
            profile={profile}
            onView={(next) => {
              setView(next);
              if (next === "local") {
                const home = maps.find(isCity);
                if (home && snapshot?.map.id !== home.id) openMap(home.id);
              }
            }}
            onTaste={() => openProfile("onboarding")}
            onProfile={() => openProfile("edit")}
            onPlanTrip={() => setTripOpen(true)}
            filters={filters}
            tab={tab}
            selectedId={selectedId}
            error={error}
            pending={pending}
            onTab={setTab}
            onFilter={changeFilters}
            onAskAi={() => setAskOpen(true)}
            onSelect={selectPlace}
            onBack={() => setSelectedId(null)}
            onOpenMap={openMap}
            onCommit={commit}
            onDialog={setDialog}
            onShare={collab.role === "owner" && !everywhereOpen ? startShare : undefined}
            onEditShare={editShare}
            sharesKey={sharesKey}
            nearbyCount={nearby?.places.length ?? 0}
            onEditRoute={() => setRouteOpen(true)}
            onShowOnMap={showOnMap}
            viewer={viewer}
            pick={pick}
            canAdd={canAdd}
            savedPick={savedPick}
            onChoosePlace={openPlace}
            onClosePick={() => setPick(null)}
            onSavePick={savePick}
            planDayId={planDayId}
            onPlanDay={setPlanDayId}
          />
        </aside>
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0">
            {snapshot ? (
              <MapCanvas
                apiKey={boot.mapsKey}
                mapId={boot.googleMapId}
                places={shown}
                legendPlaces={snapshot.places}
                filters={filters}
                searches={searches}
                onFiltersChange={changeFilters}
                lists={snapshot.lists}
                selectedId={selectedId}
                onSelect={selectPlace}
                people={collab.pins}
                selectedPersonId={personId}
                onSelectPerson={(id) => {
                  setPersonId(id);
                  setSelectedId(null);
                }}
                center={startAt?.mapId === snapshot.map.id ? { lat: startAt.lat, lng: startAt.lng } : { lat: snapshot.map.centerLat, lng: snapshot.map.centerLng }}
                placeQuery={snapshot.map.destination || snapshot.map.title}
                route={view === "discover" ? null : mapRoute}
                stopOrders={planOverlay?.badges}
                cameraKey={`${snapshot.map.id}:${fitCount}`}
                focus={mapFocus}
                countryCode={mapEmojiContext(snapshot.map).countryCode}
                pois={mapPois}
                onPickPlace={canAdd ? openPlace : undefined}
                onPickPoint={canAdd ? openPoint : undefined}
                draft={pick?.point ?? null}
                quietId={quietId}
              />
            ) : (
              <div className="grid h-full place-items-center chart-surface p-6 text-center">
                <p className="max-w-sm font-serif text-3xl">Create a map to drop the first pin.</p>
              </div>
            )}
          </div>
          <div
            className={`pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-3 pr-[4.75rem] lg:hidden ${sheet === "full" ? "max-lg:hidden" : ""}`}
            data-map-chrome
          >
            <div className="pointer-events-auto">
              <Wordmark tone="map" />
            </div>
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                aria-label="Profile"
                data-profile
                className="grid h-10 w-10 place-items-center rounded-full bg-card text-sm font-semibold shadow-[var(--shadow)]"
                onClick={() => openProfile("edit")}
              >
                {initials(boot.displayName || "You")}
              </button>
              {snapshot && !everywhereOpen ? <PeopleButton floating members={collab.members} onClick={() => setDialog("share")} /> : null}
            </div>
          </div>
          {snapshot && tripRoute && view !== "discover" ? (
            <RouteBar
              map={snapshot.map}
              focus={routeFocus}
              ideasOpen={ideasOpen}
              onFocus={setRouteFocus}
              onToggleIdeas={() => setIdeasOpen((open) => !open)}
              onAdded={(bundle) => apply(bundle)}
            />
          ) : null}
          {snapshot && handoffMapId === snapshot.map.id && view !== "discover" ? (
            <TripHandoff
              map={snapshot.map}
              preferredAi={profile.preferredAi}
              onPreferredAi={(preferredAi) => setProfile((current) => ({ ...current, preferredAi }))}
              onBrowseIdeas={() => {
                setIdeasOpen(true);
                setHandoffMapId(null);
              }}
              onDismiss={() => setHandoffMapId(null)}
            />
          ) : null}
          <BottomSheet
            sheet={sheet}
            onSheet={setSheet}
            header={
              sheet === "full" || (snapshot && view !== "discover") ? (
                <div className="bg-card">
                  {sheet === "full" ? (
                    <div data-sheet-title className="border-b border-line px-4 pb-2">
                      {snapshot ? (
                        <p className="text-xs font-semibold uppercase tracking-wide text-lilac">
                          {snapshot.map.isEverywhere ? "All your maps" : snapshot.map.kind === "trip" ? "Trip" : "City guide"}
                          {snapshot.map.destination ? ` · ${snapshot.map.destination}` : ""}
                        </p>
                      ) : null}
                      <MapSwitcher
                        title={snapshot?.map.title ?? "Choose a map"}
                        maps={maps}
                        currentId={snapshot?.map.id ?? null}
                        onOpenMap={openMap}
                        onNewMap={() => setDialog("new")}
                        onNewTrip={() => setTripOpen(true)}
                      />
                    </div>
                  ) : null}
                  {snapshot && view !== "discover" ? (
                    <div className="border-b border-line">
                      <FilterBar snapshot={atlas ?? { ...snapshot, newIds, searches }} filters={filters} onChange={changeFilters} onAskAi={() => setAskOpen(true)} onExpand={() => setSheet("full")} />
                    </div>
                  ) : null}
                </div>
              ) : null
            }
          >
            <div className="min-h-full">
              <Journal
                boot={boot}
                maps={maps}
                snapshot={atlas}
                authors={authors}
                members={collab.members}
                stats={stats}
                view={view}
                profile={profile}
                onView={(next) => {
                  setView(next);
                  if (next === "local") {
                    const home = maps.find(isCity);
                    if (home && snapshot?.map.id !== home.id) openMap(home.id);
                  }
                }}
                onTaste={() => openProfile("onboarding")}
            onProfile={() => openProfile("edit")}
                onPlanTrip={() => setTripOpen(true)}
                filters={filters}
                tab={tab}
                selectedId={selectedId}
                error={error}
                pending={pending}
                onTab={setTab}
                onFilter={changeFilters}
            onAskAi={() => setAskOpen(true)}
                onSelect={selectPlace}
                onBack={() => setSelectedId(null)}
                onOpenMap={openMap}
                onCommit={commit}
                onDialog={setDialog}
                onShare={collab.role === "owner" && !everywhereOpen ? startShare : undefined}
                onEditShare={editShare}
                sharesKey={sharesKey}
            nearbyCount={nearby?.places.length ?? 0}
                onEditRoute={() => setRouteOpen(true)}
                onShowOnMap={showOnMap}
                viewer={viewer}
                pick={pick}
                canAdd={canAdd}
                savedPick={savedPick}
                onChoosePlace={openPlace}
                onClosePick={() => setPick(null)}
                onSavePick={savePick}
                planDayId={planDayId}
                onPlanDay={setPlanDayId}
                compact
              />
            </div>
          </BottomSheet>
          {selectedPerson ? <PersonCard pin={selectedPerson} onClose={() => setPersonId(null)} /> : null}
          {snapshot && view !== "discover" ? (
            <MapControlRail
              tucked={sheet === "full"}
              covered={handoffMapId === snapshot.map.id}
              showPing={shared}
              pingBusy={collab.busy}
              preferredAi={profile.preferredAi}
              onAskAi={() => setAskOpen(true)}
              onPing={() => void collab.ping()}
              onShareLocation={shared ? () => setDialog("share") : undefined}
            />
          ) : null}
          {snapshot && view !== "discover" ? (
            <AskAi
              map={snapshot.map}
              preferredAi={profile.preferredAi}
              refreshKey={activityTick}
              open={askOpen}
              onOpenChange={setAskOpen}
              demoKey={boot.demoKey}
              mode={boot.mode}
              profile={profile}
              onPreferredAi={(preferredAi) => setProfile((current) => ({ ...current, preferredAi }))}
            />
          ) : null}
        </div>
      </div>
      {sharing && snapshot?.map.id === sharing.draft.mapId ? (
        <ShareDialog
          key={sharing.draft.id ?? "new"}
          start={sharing.draft}
          updatedAt={sharing.updatedAt}
          places={snapshot.places.filter((place) => !place.linked)}
          lists={ownLists(snapshot.lists)}
          onClose={() => setSharing(null)}
          onChanged={() => setSharesKey((key) => key + 1)}
        />
      ) : null}
      {dialog === "share" && snapshot ? (
        <PeopleSheet
          map={snapshot.map}
          members={collab.members}
          invites={collab.invites}
          role={collab.role}
          mode={collab.mode}
          note={collab.note}
          status={collab.status ?? error}
          busy={collab.busy}
          pending={pending}
          onClose={() => setDialog(null)}
          onNote={collab.setNote}
          onMode={(next) => void collab.chooseMode(next)}
          onPing={() => void collab.ping()}
          onCreate={(next) => void collab.createLink(next)}
          onReset={(invite) => void collab.resetLink(invite)}
          onRemove={(userId) => void collab.removePerson(userId)}
          onCommit={commit}
        />
      ) : null}
      {dialog === "post" && snapshot ? (
        <Modal title="Add from a post" onClose={() => setDialog(null)}>
          <PostPlaces inDialog mapId={snapshot.map.id} lists={ownLists(snapshot.lists)} pending={pending} onCommit={commit} onClose={() => setDialog(null)} />
        </Modal>
      ) : null}
      {dialog === "import" && snapshot ? (
        <ImportDialog maps={maps.filter((map) => map.accessRole !== "viewer")} openMapId={snapshot.map.id} onChanged={openMap} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "saved" && nearby && nearby.places.length > 0 && !tripOpen ? (
        <SavedPlacesDialog key={nearby.tripId} tripId={nearby.tripId} places={nearby.places} pending={pending} onCommit={commit} onClose={() => setDialog(null)} />
      ) : null}
      {dialog === "deleted" && snapshot ? <DeletedDialog mapId={snapshot.map.id} onCommit={commit} onClose={() => setDialog(null)} /> : null}
      {dialog === "connect" ? (
        <ConnectDialog
          demoKey={boot.demoKey}
          mode={boot.mode}
          profile={profile}
          map={snapshot?.map ?? null}
          initialStep={startOnPaste ? 2 : 1}
          initialPlatform={profile.preferredAi ?? connectedPlatform(connectedClient)}
          onPreferredAi={(preferredAi) => setProfile((current) => ({ ...current, preferredAi }))}
          onClose={() => setDialog(null)}
        />
      ) : null}
      {tasteOpen ? (
        <TasteSurvey
          initialCity={maps.find(isCity)?.destination || maps.find(isCity)?.title || ""}
          profile={profile}
          mode={tasteMode}
          accountMode={boot.mode}
          onIconMode={(iconMode) => setProfile((current) => ({ ...current, iconMode }))}
          onClose={() => setTasteOpen(false)}
          onSaved={(result) => {
            setProfile(result.profile);
            if (tasteMode === "onboarding") {
              apply(result.bundle);
              setView("local");
            }
          }}
        />
      ) : null}
      {tripOpen ? (
        <TripSurvey
          profile={profile}
          onClose={() => setTripOpen(false)}
          onCreated={(bundle) => {
            apply(bundle);
            setView("trips");
            setRouteFocus("all");
            setIdeasOpen(false);
            setHandoffMapId(bundle.snapshot.map.id);
            setTripOpen(false);
            setDialog("saved");
          }}
        />
      ) : null}
      {routeOpen && snapshot ? (
        <EditRoute
          map={snapshot.map}
          onClose={() => setRouteOpen(false)}
          onSaved={(bundle) => {
            apply(bundle);
            setRouteOpen(false);
            setRouteFocus("all");
            setIdeasOpen(true);
          }}
        />
      ) : null}
      {dialog === "account" ? (
        <Modal title="Account" onClose={() => setDialog(null)}>
          <p className="text-sm text-muted">
            {boot.mode === "demo"
              ? "This is the local demo atlas. Connect Supabase to keep your own maps."
              : boot.email}
          </p>
          <Button
            className="mt-4 w-full"
            onClick={() => {
              setDialog(null);
              openProfile("edit");
            }}
          >
            Profile
          </Button>
          <p className="mt-2 text-sm text-muted">Dietary, food and drink, trip style, pace, and what stays private on a group trip.</p>
          {boot.mode === "supabase" ? (
            <form action={signOutAction} className="mt-4">
              <Button type="submit" variant="line">
                Sign out
              </Button>
            </form>
          ) : null}
          {boot.mode === "supabase" ? <DeleteAccountButton /> : null}
          <LegalLinks />
        </Modal>
      ) : null}
      {dialog === "new" ? (
        <NewMapDialog
          pending={pending}
          onClose={() => setDialog(null)}
          onCreate={(input) =>
            commit(
              createMapAction(input).then((result) => {
                if (result.ok) setDialog(null);
                return result;
              }),
            )
          }
        />
      ) : null}
      {selected && snapshot ? <span className="sr-only">{selected.name}</span> : null}
    </div>
  );
}

const NO_PLACES: PlaceRecord[] = [];

function Journal({
  boot,
  maps,
  snapshot,
  authors,
  members,
  stats,
  view,
  profile,
  onView,
  onTaste,
  onProfile,
  onPlanTrip,
  filters,
  tab,
  selectedId,
  error,
  pending,
  onTab,
  onFilter,
  onAskAi,
  onSelect,
  onBack,
  onOpenMap,
  onCommit,
  onDialog,
  onShare,
  onEditShare,
  sharesKey,
  nearbyCount,
  onEditRoute,
  onShowOnMap,
  viewer,
  pick = null,
  canAdd = false,
  savedPick = null,
  onChoosePlace,
  onClosePick,
  onSavePick,
  planDayId,
  onPlanDay,
  compact = false,
}: {
  boot: BootPayload;
  maps: ClientMap[];
  snapshot: (AtlasSnapshot & FilterContext) | null;
  authors: Record<string, string>;
  members: CollabMember[];
  stats: OwnerStats;
  view: AtlasView;
  profile: UserProfile;
  onView: (view: AtlasView) => void;
  onTaste: () => void;
  onProfile: () => void;
  onPlanTrip: () => void;
  filters: MapFilters;
  tab: Tab;
  selectedId: string | null;
  error: string | null;
  pending: boolean;
  onTab: (tab: Tab) => void;
  onFilter: (filters: MapFilters) => void;
  onAskAi: () => void;
  onSelect: (id: string) => void;
  onBack: () => void;
  onOpenMap: (id: string) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
  onDialog: (dialog: Dialog) => void;
  onShare?: (placeIds: string[], listId?: string) => void;
  onEditShare: (share: MapShare) => void;
  sharesKey: number;
  /** How many saved places this trip could use. */
  nearbyCount: number;
  onEditRoute: () => void;
  onShowOnMap: (placeId: string) => void;
  viewer: { lat: number; lng: number } | null;
  pick?: MapPick | null;
  canAdd?: boolean;
  savedPick?: PlaceRecord | null;
  onChoosePlace?: (placeId: string) => void;
  onClosePick?: () => void;
  onSavePick?: (input: { listId: string; notes: string; newListName: string; sources?: SourceDraft[] }) => void;
  planDayId: string;
  onPlanDay: (id: string) => void;
  compact?: boolean;
}) {
  const selected = snapshot?.places.find((place) => place.id === selectedId);
  const list = snapshot?.lists.find((item) => item.id === selected?.listId);
  const root = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = compact ? root.current?.closest("[data-sheet-scroll]") : scroller.current;
    node?.scrollTo({ top: 0 });
  }, [tab, selectedId, compact, pick?.status]);
  return (
    <div ref={root} className={`flex min-h-0 flex-col bg-card ${compact ? "min-h-full" : "h-full"}`}>
      <header className={`space-y-3 border-b border-line px-4 py-3 ${compact ? "pt-1" : ""}`}>
        {compact ? null : (
          <div className="flex items-center justify-between">
            <Wordmark />
            <button type="button" className="text-sm text-muted" onClick={() => onDialog("account")}>
              {boot.displayName ?? "Account"}
            </button>
          </div>
        )}
        {!compact && snapshot && view !== "discover" ? (
          <FilterBar snapshot={snapshot} filters={filters} onChange={onFilter} onAskAi={onAskAi} />
        ) : null}
        <div className="flex flex-wrap items-center gap-4 border-b border-line pb-2">
          {(["local", "trips", "discover"] as const).map((item) => (
            <NavTab key={item} active={view === item} onClick={() => onView(item)}>
              {item === "local" ? "Cities" : item === "trips" ? "Trips" : "Discover"}
            </NavTab>
          ))}
          <button type="button" className="link-btn text-rose text-sm" onClick={onProfile}>
            Profile
          </button>
        </div>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {compact ? null : snapshot ? (
              <p className="text-xs font-semibold uppercase tracking-wide text-lilac">
                {snapshot.map.isEverywhere ? "All your maps" : snapshot.map.kind === "trip" ? "Trip" : "City guide"}
                {snapshot.map.destination ? ` · ${snapshot.map.destination}` : ""}
              </p>
            ) : null}
            {compact ? null : (
              <MapSwitcher
                title={snapshot?.map.title ?? "Choose a map"}
                maps={maps}
                currentId={snapshot?.map.id ?? null}
                onOpenMap={onOpenMap}
                onNewMap={() => onDialog("new")}
                onNewTrip={onPlanTrip}
              />
            )}
            {snapshot && !pick ? (
              <>
                {(snapshot.map.memberCount ?? 1) > 1 ? (
                  <p className="text-xs text-muted">Shared · {snapshot.map.memberCount} people</p>
                ) : null}
                <p className="text-sm text-muted">
                  {snapshot.places.length} places · {snapshot.places.filter((place) => place.visited).length} visited
                  {snapshot.map.kind === "trip" ? ` · ${snapshot.days.length} days` : ""}
                </p>
                <div className="flex gap-3">
                  {snapshot.map.kind === "trip" ? (
                    <button type="button" className="text-sm text-sea" data-edit-route onClick={onEditRoute}>
                      Edit route
                    </button>
                  ) : null}
                  {snapshot.map.isEverywhere ? null : (
                    <button
                      type="button"
                      className="text-sm text-danger"
                      onClick={() => {
                        void confirmDeleteMap(snapshot.map).then((sure) => sure && onCommit(deleteMapAction(snapshot.map.id)));
                      }}
                    >
                      Delete map
                    </button>
                  )}
                </div>
              </>
            ) : null}
          </div>
          {compact || !snapshot || snapshot.map.isEverywhere ? null : <PeopleButton members={members} className="h-11" onClick={() => onDialog("share")} />}
        </div>
      </header>
      {canAdd && snapshot && view !== "discover" && onChoosePlace && !pick ? (
        <PlaceSearchBox
          center={{ lat: snapshot.map.centerLat, lng: snapshot.map.centerLng }}
          places={snapshot.places}
          lists={snapshot.lists}
          onSelect={onSelect}
          onChoose={onChoosePlace}
        />
      ) : null}
      {error ? <p className="bg-paper-2 px-4 py-2 text-sm text-danger">{error}</p> : null}
      {view === "discover" ? <DiscoverPanel homeCity={profile.homeCity} /> : null}
      {view === "trips" ? (
        <div className="space-y-2 border-b border-line px-4 py-3">
          <Button className="w-full" onClick={onPlanTrip}>
            + Plan a Trip
          </Button>
          <div className="flex gap-2 overflow-x-auto">
            {maps.filter((map) => map.kind === "trip").map((map) => (
              <button
                key={map.id}
                type="button"
                className={`shrink-0 text-sm underline underline-offset-4 ${snapshot?.map.id === map.id ? "font-semibold text-rose decoration-rose" : "text-muted decoration-transparent"}`}
                onClick={() => onOpenMap(map.id)}
              >
                <StoredIcon value={map.coverEmoji} size={16} /> {map.title}
                {(map.memberCount ?? 1) > 1 ? <span className="ml-2 text-xs opacity-80">Shared · {map.memberCount} people</span> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {view === "local" && !maps.some((map) => map.kind === "hometown") ? (
        <div className="space-y-3 p-4">
          <p className="text-sm text-muted">Add your home city to open a local map.</p>
          <Button onClick={onTaste}>Taste Profile</Button>
        </div>
      ) : null}
      {view === "discover" || (view === "local" && !maps.some((map) => map.kind === "hometown")) || (view === "trips" && snapshot?.map.kind !== "trip") ? null : !snapshot ? (
        <div className="p-4">
          <Button onClick={() => onDialog("new")}>Create a map</Button>
        </div>
      ) : pick && onClosePick && onSavePick ? (
        <AddFromMap
          key={pick.status === "ready" ? pick.place.googlePlaceId : pick.status}
          pick={pick}
          lists={ownLists(snapshot.lists)}
          saved={savedPick}
          canAdd={canAdd}
          pending={pending}
          onClose={onClosePick}
          onSave={onSavePick}
        />
      ) : selected ? (
        <div className={compact ? "" : "min-h-0 flex-1 overflow-y-auto"}>
          <PlaceCard
            key={selected.id}
            place={selected}
            list={list}
            map={snapshot.map}
            pending={pending}
            onBack={onBack}
            onCommit={onCommit}
            onShowOnMap={() => onShowOnMap(selected.id)}
            viewer={viewer}
            authorName={selected.addedBy ? authors[selected.addedBy] : null}
            sources={snapshot.sources}
            placeNotes={snapshot.notes}
            noteLinks={snapshot.noteLinks}
            days={snapshot.days}
            stops={snapshot.stops}
            lists={snapshot.lists}
            canKeep={canKeep(snapshot, selected, members.find((member) => member.isYou)?.userId ?? null)}
          />
        </div>
      ) : (
        <>
          <div className="flex gap-3 border-b border-line px-3 py-2">
            <TabButton active={tab === "places"} onClick={() => onTab("places")}>Places</TabButton>
            {snapshot.map.kind === "trip" ? (
              <TabButton active={tab === "days"} onClick={() => onTab("days")}>Days</TabButton>
            ) : null}
            {snapshot.map.kind === "trip" ? (
              <TabButton active={tab === "plan"} onClick={() => onTab("plan")}>Plan</TabButton>
            ) : null}
            {snapshot.map.kind === "trip" ? (
              <TabButton active={tab === "today"} onClick={() => onTab("today")}>Today</TabButton>
            ) : null}
            <TabButton active={tab === "visited"} onClick={() => onTab("visited")}>Visited</TabButton>
          </div>
          <div ref={scroller} className={compact ? "" : "min-h-0 flex-1 overflow-y-auto"}>
            {nearbyCount > 0 && (tab === "places" || tab === "plan") ? <SavedNearby count={nearbyCount} onOpen={() => onDialog("saved")} /> : null}
            {tab === "places" ? (
              <PlacesPanel
                snapshot={snapshot}
                filters={filters}
                preferredAi={profile.preferredAi}
                pending={pending}
                onSelect={onSelect}
                onCommit={onCommit}
                onShare={onShare}
                onAddPost={canAdd || snapshot.map.isEverywhere ? () => onDialog("post") : undefined}
                onImport={SHOWS_IMPORT && (canAdd || snapshot.map.isEverywhere) ? () => onDialog("import") : undefined}
                onDeleted={canAdd || snapshot.map.isEverywhere ? () => onDialog("deleted") : undefined}
                shared={onShare ? <MyShares key={sharesKey} mapId={snapshot.map.id} mapTitle={snapshot.map.title} onEdit={onEditShare} /> : null}
                authors={authors}
              />
            ) : null}
            {tab === "days" && snapshot.map.kind === "trip" ? (
              <DaysPanel snapshot={snapshot} pending={pending} onCommit={onCommit} onSelect={onSelect} />
            ) : null}
            {tab === "plan" && snapshot.map.kind === "trip" ? (
              <PlanPanel
                snapshot={snapshot}
                pending={pending}
                dayId={planDayId}
                onDay={onPlanDay}
                onCommit={onCommit}
                onSelect={onSelect}
                canEdit={canAdd}
              />
            ) : null}
            {tab === "today" && snapshot.map.kind === "trip" ? (
              <TodayPanel snapshot={snapshot} pending={pending} canEdit={canAdd} onCommit={onCommit} onSelect={onSelect} onShare={() => onDialog("share")} />
            ) : null}
            {tab === "visited" ? <VisitedPanel snapshot={snapshot} stats={stats} onSelect={onSelect} /> : null}
          </div>
        </>
      )}
    </div>
  );
}

function MapSwitcher({
  title,
  maps,
  currentId,
  onOpenMap,
  onNewMap,
  onNewTrip,
}: {
  title: string;
  maps: ClientMap[];
  currentId: string | null;
  onOpenMap: (id: string) => void;
  onNewMap: () => void;
  onNewTrip: () => void;
}) {
  const [open, setOpen] = useState(false);
  const guides = maps.filter(isCity);
  const trips = maps.filter((map) => map.kind === "trip");

  function pick(id: string) {
    setOpen(false);
    onOpenMap(id);
  }

  return (
    <>
      <button
        type="button"
        data-map-switcher
        className="flex w-full min-w-0 items-center gap-2 py-0.5 text-left"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Switch map, ${title}`}
        onClick={() => setOpen(true)}
      >
        <span className="min-w-0 truncate font-serif text-xl tracking-tight">{title}</span>
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-ink/25 bg-paper-2 text-ink" aria-hidden>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
            <path d="M3.2 6.1 8 10.6l4.8-4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 sm:items-center sm:p-6"
          role="presentation"
          onMouseDown={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Your maps"
            data-map-picker
            className="max-h-[80dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[var(--shadow)] sm:max-w-md sm:rounded-3xl"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-serif text-2xl tracking-tight">Your maps</h2>
              <button type="button" className="text-sm font-semibold text-muted" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
            <button type="button" data-everywhere className="flex w-full items-center gap-2 rounded-xl px-2 py-2.5 text-left hover:bg-paper" onClick={() => pick(EVERYWHERE)}>
              <StoredIcon value="map" size={18} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">Everywhere</span>
                <span className="block text-xs text-muted">Every place you&apos;ve saved, on one map</span>
              </span>
            </button>
            <MapSwitchGroup label="Maps" maps={guides} currentId={currentId} onPick={pick} />
            <MapSwitchGroup label="Trips" maps={trips} currentId={currentId} onPick={pick} />
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line pt-3">
              <button type="button" data-new-map className="h-11 rounded-full border border-line bg-card text-sm font-semibold" onClick={() => { setOpen(false); onNewMap(); }}>
                New map
              </button>
              <button type="button" data-new-trip className="h-11 rounded-full bg-accent text-sm font-semibold text-accent-ink" onClick={() => { setOpen(false); onNewTrip(); }}>
                New trip
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

function MapSwitchGroup({
  label,
  maps,
  currentId,
  onPick,
}: {
  label: string;
  maps: ClientMap[];
  currentId: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <section className="mt-2">
      <h3 className="px-2 text-xs font-semibold uppercase tracking-wide text-muted">{label}</h3>
      {maps.length === 0 ? <p className="px-2 py-2 text-sm text-muted">None yet</p> : null}
      <ul>
        {maps.map((map) => {
          const current = map.id === currentId;
          return (
            <li key={map.id}>
              <button
                type="button"
                data-map-option={map.id}
                aria-current={current ? "true" : undefined}
                className="flex w-full items-center gap-2 rounded-xl px-2 py-2.5 text-left hover:bg-paper"
                onClick={() => onPick(map.id)}
              >
                <StoredIcon value={map.coverEmoji} size={18} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{map.title}</span>
                {current ? <StoredIcon value="check" size={16} className="text-accent" /> : <span className="w-4" />}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className="nav-tab min-h-11 flex-1 text-center text-sm" data-active={active ? "true" : undefined} onClick={onClick}>
      {children}
    </button>
  );
}

function SetupBanner({ missing, mode }: { missing: BootPayload["missing"]; mode: BootPayload["mode"] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-line bg-paper-2 px-4 py-2 text-sm">
      <div className="flex items-center justify-between gap-3">
        <p>
          {mode === "demo" ? "Demo atlas is loaded locally." : "Setup is incomplete."}{" "}
          <button type="button" className="link-btn text-rose text-sm" onClick={() => setOpen((value) => !value)}>
            {open ? "Hide setup" : "Show required env vars"}
          </button>
        </p>
      </div>
      {open ? (
        <ul className="mt-2 space-y-1 text-muted">
          {missing.map((item) => (
            <li key={item.key}>
              <span className="font-mono text-ink">{item.key}</span> — {item.purpose}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function NewMapDialog({
  pending,
  onClose,
  onCreate,
}: {
  pending: boolean;
  onClose: () => void;
  onCreate: (input: { title: string; kind: "trip" | "hometown"; destination?: string; startDate?: string; endDate?: string }) => void;
}) {
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<"trip" | "hometown">("trip");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  return (
    <Modal title="New map" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate({
            title,
            kind,
            destination: destination || undefined,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
          });
        }}
      >
        <Field label="Title">
          <input className={controlClass} value={title} onChange={(event) => setTitle(event.target.value)} required />
        </Field>
        <Field label="Kind">
          <select className={controlClass} value={kind} onChange={(event) => setKind(event.target.value as "trip" | "hometown")}>
            <option value="trip">Trip</option>
            <option value="hometown">Hometown / city guide</option>
          </select>
        </Field>
        <Field label="Destination">
          <input className={controlClass} value={destination} onChange={(event) => setDestination(event.target.value)} />
        </Field>
        {kind === "trip" ? (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start">
              <input className={controlClass} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            </Field>
            <Field label="End">
              <input className={controlClass} type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            </Field>
          </div>
        ) : null}
        <Button type="submit" disabled={pending || title.trim().length === 0}>
          Create map
        </Button>
      </form>
    </Modal>
  );
}

function connectedPlatform(clientName: string | null): AiPlatformId {
  if (!clientName) return "chatgpt";
  return guessPlatform(clientName) ?? "other";
}

function matchSavedPlace(places: PlaceRecord[], place: PlaceSearchResult): PlaceRecord | null {
  if (!place.googlePlaceId.startsWith("geo:")) {
    const byId = places.find((item) => item.googlePlaceId === place.googlePlaceId);
    if (byId) return byId;
  }
  return places.find((item) => item.name === place.name && metersBetween(item, place) < 40) ?? null;
}

async function confirmDeleteMap(map: { id: string; title: string }): Promise<boolean> {
  const trips = await tripsUsingAction({ mapId: map.id });
  const warning = trips.ok ? usedOnTripsText(trips.data, "map") : null;
  return window.confirm([`Delete ${map.title}?`, warning].filter(Boolean).join(" "));
}

function newestMatch(places: PlaceRecord[], place: PlaceSearchResult, googlePlaceId: string | null): PlaceRecord | null {
  const matches = places.filter((item) =>
    googlePlaceId ? item.googlePlaceId === googlePlaceId : item.name === place.name && metersBetween(item, place) < 40,
  );
  return matches.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const dLat = (a.lat - b.lat) * 111_320;
  const dLng = (a.lng - b.lng) * 111_320 * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}
