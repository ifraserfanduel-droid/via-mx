"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type PointerEvent } from "react";

import { AskAi } from "@/components/atlas/ask-ai";
import { DaysPanel } from "@/components/atlas/days-panel";
import { DiscoverPanel } from "@/components/atlas/discover-panel";
import { ConnectDialog } from "@/components/atlas/dialogs";
import { MapControlRail } from "@/components/atlas/map-control-rail";
import { PeopleButton, PeopleSheet } from "@/components/atlas/people-sheet";
import { useTripCollab } from "@/components/atlas/use-trip-collab";
import { PersonCard } from "@/components/map/person-pin";
import { PlaceCard } from "@/components/atlas/place-card";
import { PlacesPanel } from "@/components/atlas/places-panel";
import { TasteSurvey } from "@/components/atlas/taste-survey";
import { EditRoute, TripSurvey } from "@/components/atlas/trip-survey";
import { TripHandoff } from "@/components/atlas/trip-handoff";
import { RouteBar } from "@/components/atlas/route-bar";
import { VisitedPanel } from "@/components/atlas/visited-panel";
import { MapCanvas } from "@/components/map/map-canvas";
import { AiBrandLogos } from "@/components/ui/ai-brand-logos";
import { Button, Field, Modal, NavTab, Wordmark, controlClass } from "@/components/ui";
import {
  createMapAction,
  deleteMapAction,
  loadMapAction,
  type ActionResult,
} from "@/lib/actions/atlas";
import { signOutAction } from "@/lib/actions/auth";
import { EmptyFilterAsk } from "@/components/atlas/empty-filter-ask";
import { FilterBar } from "@/components/atlas/filter-bar";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@/lib/domain/filters";
import { guessPlatform, type AiPlatformId } from "@/lib/ai/platforms";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import type { CollabMember } from "@/lib/collab/model";
import type { AtlasBundle, AtlasSnapshot, BootPayload, ClientMap, OwnerStats, UserProfile } from "@/lib/domain/types";
import { hasTripRoute, routable, routePoints, type MapRoute } from "@/lib/trips/route";

type Dialog = "share" | "connect" | "account" | "new" | null;
type Tab = "places" | "days" | "visited";
type AtlasView = "local" | "trips" | "discover";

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
  const [tab, setTab] = useState<Tab>("places");
  const [dialog, setDialog] = useState<Dialog>(startOnPaste ? "connect" : null);
  const [view, setView] = useState<AtlasView>("local");
  const [profile, setProfile] = useState<UserProfile>(boot.profile);
  const [tasteOpen, setTasteOpen] = useState(!boot.profile.onboardingCompleted && !startOnPaste);
  const [tripOpen, setTripOpen] = useState(false);
  const [routeOpen, setRouteOpen] = useState(false);
  const [ideasOpen, setIdeasOpen] = useState(false);
  const [routeFocus, setRouteFocus] = useState("all");
  const [handoffMapId, setHandoffMapId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<0 | 1 | 2>(1);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const sheetDrag = useRef<{ y: number; height: number; latest: number; moved: boolean } | null>(null);
  const [pending, startTransition] = useTransition();
  const [activityTick, setActivityTick] = useState(0);
  const [askOpen, setAskOpen] = useState(false);
  const activeMapId = snapshot?.map.id ?? null;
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
    const timer = window.setInterval(() => void refreshMap(), 15000);
    const stop = subscribeMapChanges(activeMapId, () => void refreshMap());
    return () => {
      cancel = true;
      window.clearInterval(timer);
      stop();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [activeMapId]);

  function apply(data: AtlasBundle) {
    setSnapshot(data.snapshot);
    setMaps(data.maps);
    setStats(data.stats);
    setSelectedId((current) => (current && data.snapshot.places.some((place) => place.id === current) ? current : null));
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

  function openMap(mapId: string) {
    setRouteFocus("all");
    setIdeasOpen(false);
    setHandoffMapId(null);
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

  const selected = snapshot?.places.find((place) => place.id === selectedId) ?? null;
  const shown = snapshot ? visiblePlaces(snapshot, filters) : [];
  const heights = ["5.75rem", "48dvh", "88dvh"];

  function sheetSnaps() {
    const viewport = window.innerHeight;
    return [92, Math.round(viewport * 0.48), Math.round(viewport * 0.88)];
  }

  function onSheetPointerDown(event: PointerEvent<HTMLButtonElement>) {
    const current = event.currentTarget.parentElement?.getBoundingClientRect().height ?? sheetSnaps()[sheet];
    sheetDrag.current = { y: event.clientY, height: current, latest: current, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function onSheetPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = sheetDrag.current;
    if (!drag) return;
    if (Math.abs(event.clientY - drag.y) > 6) drag.moved = true;
    const [min, , max] = sheetSnaps();
    const next = Math.min(max, Math.max(min, drag.height + (drag.y - event.clientY)));
    drag.latest = next;
    setDragHeight(next);
  }

  function onSheetPointerUp() {
    const drag = sheetDrag.current;
    sheetDrag.current = null;
    if (!drag) return;
    if (!drag.moved) {
      setDragHeight(null);
      setSheet((value) => (value === 2 ? 0 : ((value + 1) as 0 | 1 | 2)));
      return;
    }
    const points = sheetSnaps();
    const nearestIndex = (height: number) => {
      let nearest = 0;
      let best = Number.POSITIVE_INFINITY;
      points.forEach((point, index) => {
        const distance = Math.abs(point - height);
        if (distance < best) {
          best = distance;
          nearest = index;
        }
      });
      return nearest;
    };
    let index = nearestIndex(drag.latest);
    const startIndex = nearestIndex(drag.height);
    if (index === startIndex && Math.abs(drag.latest - drag.height) > 72) {
      index = drag.latest < drag.height ? Math.max(0, startIndex - 1) : Math.min(points.length - 1, startIndex + 1);
    }
    setSheet(index as 0 | 1 | 2);
    setDragHeight(null);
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
                label: point.kind === "arrive" ? "✈" : point.kind === "depart" ? "⌂" : String(point.index ?? ""),
              },
            ],
      ),
      focus: focused?.lat != null && focused.lng != null ? { lat: focused.lat, lng: focused.lng } : null,
      focusKey: routeFocus,
    };
  }, [snapshot, routeFocus]);

  return (
    <div className="flex h-dvh flex-col" data-demo-key={boot.demoKey ?? ""}>
      {boot.missing.length > 0 ? <SetupBanner missing={boot.missing} mode={boot.mode} /> : null}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="hidden min-h-0 w-[420px] shrink-0 border-r border-line lg:flex lg:flex-col">
          <Journal
            boot={boot}
            maps={maps}
            snapshot={snapshot}
            authors={authors}
            members={collab.members}
            stats={stats}
            view={view}
            profile={profile}
            onView={(next) => {
              setView(next);
              if (next === "local") {
                const home = maps.find((map) => map.kind === "hometown");
                if (home && snapshot?.map.id !== home.id) openMap(home.id);
              }
            }}
            onTaste={() => setTasteOpen(true)}
            onPlanTrip={() => setTripOpen(true)}
            filters={filters}
            tab={tab}
            selectedId={selectedId}
            error={error}
            pending={pending}
            onTab={setTab}
            onFilter={setFilters}
            onSelect={(id) => setSelectedId(id)}
            onBack={() => setSelectedId(null)}
            onOpenMap={openMap}
            onCommit={commit}
            onDialog={setDialog}
            onEditRoute={() => setRouteOpen(true)}
          />
        </aside>
        <div className="relative min-h-0 flex-1">
          <div className="absolute inset-0">
            {snapshot ? (
              <MapCanvas
                apiKey={boot.mapsKey}
                mapId={boot.googleMapId}
                places={shown}
                lists={snapshot.lists}
                selectedId={selectedId}
                onSelect={(id) => {
                  setSelectedId(id);
                  setPersonId(null);
                  setSheet((value) => (value === 0 ? 1 : value));
                }}
                people={collab.pins}
                selectedPersonId={personId}
                onSelectPerson={(id) => {
                  setPersonId(id);
                  setSelectedId(null);
                }}
                center={{ lat: snapshot.map.centerLat, lng: snapshot.map.centerLng }}
                placeQuery={snapshot.map.destination || snapshot.map.title}
                route={view === "discover" ? null : tripRoute}
              />
            ) : (
              <div className="grid h-full place-items-center chart-surface p-6 text-center">
                <p className="max-w-sm font-serif text-3xl">Create a map to drop the first pin.</p>
              </div>
            )}
          </div>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 p-3 lg:hidden">
            <div className="pointer-events-auto border-b border-line bg-card/90 px-3 py-2">
              <Wordmark />
            </div>
            <div className="pointer-events-auto flex items-center gap-3">
              {snapshot ? <PeopleButton members={collab.members} onClick={() => setDialog("share")} /> : null}
              <button type="button" className="link-btn inline-flex items-center gap-1.5 text-rose text-sm" onClick={() => setDialog("connect")}>
                <AiBrandLogos size={12} />
                Link AI
              </button>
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
          {snapshot && view !== "discover" && handoffMapId !== snapshot.map.id ? (
            <FilterBar
              snapshot={snapshot}
              filters={filters}
              onChange={setFilters}
              shifted={Boolean(tripRoute)}
              ideas={ideasOpen && Boolean(tripRoute)}
            />
          ) : null}
          {snapshot && view !== "discover" && handoffMapId !== snapshot.map.id && visiblePlaces(snapshot, filters).length === 0 && activeFilterCount(filters) > 0 ? (
            <div className="absolute left-3 right-3 top-40 z-20 lg:left-4 lg:max-w-sm">
              <EmptyFilterAsk mapId={snapshot.map.id} mapName={snapshot.map.title} filters={filters} preferredAi={profile.preferredAi} />
            </div>
          ) : null}
          <section
            className="absolute inset-x-0 bottom-0 z-30 flex flex-col rounded-t-3xl border border-line bg-card/95 shadow-[var(--shadow)] backdrop-blur lg:hidden"
            style={{ height: dragHeight == null ? heights[sheet] : `${dragHeight}px` }}
          >
            <button
              type="button"
              className="flex h-8 w-full touch-none items-center justify-center"
              aria-label={sheet === 2 ? "Collapse panel" : "Expand panel"}
              onPointerDown={onSheetPointerDown}
              onPointerMove={onSheetPointerMove}
              onPointerUp={onSheetPointerUp}
              onPointerCancel={onSheetPointerUp}
            >
              <span className="h-1.5 w-12 rounded-full bg-ink/20" />
            </button>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <Journal
                boot={boot}
                maps={maps}
                snapshot={snapshot}
                authors={authors}
                members={collab.members}
                stats={stats}
                view={view}
                profile={profile}
                onView={(next) => {
                  setView(next);
                  if (next === "local") {
                    const home = maps.find((map) => map.kind === "hometown");
                    if (home && snapshot?.map.id !== home.id) openMap(home.id);
                  }
                }}
                onTaste={() => setTasteOpen(true)}
                onPlanTrip={() => setTripOpen(true)}
                filters={filters}
                tab={tab}
                selectedId={selectedId}
                error={error}
                pending={pending}
                onTab={setTab}
                onFilter={setFilters}
                onSelect={setSelectedId}
                onBack={() => setSelectedId(null)}
                onOpenMap={openMap}
                onCommit={commit}
                onDialog={setDialog}
                onEditRoute={() => setRouteOpen(true)}
                compact
              />
            </div>
          </section>
          {selectedPerson ? <PersonCard pin={selectedPerson} onClose={() => setPersonId(null)} /> : null}
          {snapshot && view !== "discover" ? (
            <MapControlRail
              tucked={sheet === 2}
              raised={sheet === 0}
              covered={handoffMapId === snapshot.map.id}
              showPing={shared}
              pingBusy={collab.busy}
              onAskAi={() => setAskOpen(true)}
              onPing={() => void collab.ping()}
              onShareLocation={shared ? () => setDialog("share") : undefined}
            />
          ) : null}
          {snapshot && view !== "discover" ? (
            <AskAi
              map={snapshot.map}
              preferredAi={profile.preferredAi}
              covered={handoffMapId === snapshot.map.id}
              refreshKey={activityTick}
              open={askOpen}
              onOpenChange={setAskOpen}
              hideLauncher
              onPreferredAi={(preferredAi) => setProfile((current) => ({ ...current, preferredAi }))}
              onConnect={() => {
                setDialog("connect");
              }}
            />
          ) : null}
        </div>
      </div>
      {dialog === "share" && snapshot ? (
        <PeopleSheet
          map={snapshot.map}
          members={collab.members}
          invites={collab.invites}
          role={collab.role}
          mode={collab.mode}
          note={collab.note}
          status={collab.status}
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
          initialCity={maps.find((map) => map.kind === "hometown")?.destination || maps.find((map) => map.kind === "hometown")?.title || ""}
          profile={profile}
          onClose={() => setTasteOpen(false)}
          onSaved={(result) => {
            setProfile(result.profile);
            apply(result.bundle);
            setView("local");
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
          {boot.mode === "supabase" ? (
            <form action={signOutAction} className="mt-4">
              <Button type="submit" variant="line">
                Sign out
              </Button>
            </form>
          ) : null}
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
  onPlanTrip,
  filters,
  tab,
  selectedId,
  error,
  pending,
  onTab,
  onFilter,
  onSelect,
  onBack,
  onOpenMap,
  onCommit,
  onDialog,
  onEditRoute,
  compact = false,
}: {
  boot: BootPayload;
  maps: ClientMap[];
  snapshot: AtlasSnapshot | null;
  authors: Record<string, string>;
  members: CollabMember[];
  stats: OwnerStats;
  view: AtlasView;
  profile: UserProfile;
  onView: (view: AtlasView) => void;
  onTaste: () => void;
  onPlanTrip: () => void;
  filters: MapFilters;
  tab: Tab;
  selectedId: string | null;
  error: string | null;
  pending: boolean;
  onTab: (tab: Tab) => void;
  onFilter: (filters: MapFilters) => void;
  onSelect: (id: string) => void;
  onBack: () => void;
  onOpenMap: (id: string) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
  onDialog: (dialog: Dialog) => void;
  onEditRoute: () => void;
  compact?: boolean;
}) {
  const selected = snapshot?.places.find((place) => place.id === selectedId);
  const list = snapshot?.lists.find((item) => item.id === selected?.listId);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [tab, selectedId]);
  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <header className={`space-y-3 border-b border-line px-4 py-3 ${compact ? "pt-1" : ""}`}>
        {compact ? null : (
          <div className="flex items-center justify-between">
            <Wordmark />
            <button type="button" className="text-sm text-muted" onClick={() => onDialog("account")}>
              {boot.displayName ?? "Account"}
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 border-b border-line pb-2">
          {(["local", "trips", "discover"] as const).map((item) => (
            <NavTab key={item} active={view === item} onClick={() => onView(item)}>
              {item === "local" ? "Local" : item === "trips" ? "Trips" : "Discover"}
            </NavTab>
          ))}
          <button type="button" className="link-btn text-rose text-sm" onClick={onTaste}>
            Taste profile
          </button>
        </div>
        <div className="flex items-center gap-2">
          <label className="min-w-0 flex-1 text-sm">
            <span className="sr-only">Current map</span>
            <select
              className={controlClass}
              value={snapshot?.map.id ?? ""}
              onChange={(event) => {
                if (event.target.value === "new") onDialog("new");
                else onOpenMap(event.target.value);
              }}
            >
              {maps.map((map) => (
                <option key={map.id} value={map.id}>
                  {map.coverEmoji} {map.title}
                </option>
              ))}
              <option value="new">New map</option>
            </select>
          </label>
          {compact ? null : (
            <>
              {snapshot ? <PeopleButton members={members} className="h-11" onClick={() => onDialog("share")} /> : null}
              <button type="button" className="link-btn inline-flex items-center gap-1.5 text-rose text-sm" onClick={() => onDialog("connect")}>
                <AiBrandLogos size={12} />
                Link AI
              </button>
            </>
          )}
        </div>
        {snapshot ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-lilac">
              {snapshot.map.kind === "trip" ? "Trip" : "City guide"}
              {snapshot.map.destination ? ` · ${snapshot.map.destination}` : ""}
            </p>
            <h1 className="font-serif text-3xl tracking-tight">{snapshot.map.title}</h1>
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
              <button
                type="button"
                className="text-sm text-danger"
                onClick={() => {
                  if (!window.confirm(`Delete ${snapshot.map.title}?`)) return;
                  onCommit(deleteMapAction(snapshot.map.id));
                }}
              >
                Delete map
              </button>
            </div>
          </div>
        ) : null}
      </header>
      {error ? <p className="bg-[#f8e8e4] px-4 py-2 text-sm text-danger">{error}</p> : null}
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
                {map.coverEmoji} {map.title}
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
      ) : selected ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          <PlaceCard
            key={selected.id}
            place={selected}
            list={list}
            pending={pending}
            onBack={onBack}
            onCommit={onCommit}
            authorName={selected.addedBy ? authors[selected.addedBy] : null}
          />
        </div>
      ) : (
        <>
          <div className="flex gap-3 border-b border-line px-3 py-2">
            <TabButton active={tab === "places"} onClick={() => onTab("places")}>Places</TabButton>
            {snapshot.map.kind === "trip" ? (
              <TabButton active={tab === "days"} onClick={() => onTab("days")}>Days</TabButton>
            ) : null}
            <TabButton active={tab === "visited"} onClick={() => onTab("visited")}>Visited</TabButton>
          </div>
          <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
            {tab === "places" ? (
              <PlacesPanel
                snapshot={snapshot}
                filters={filters}
                preferredAi={profile.preferredAi}
                pending={pending}
                onSelect={onSelect}
                onFilterList={(listId) => onFilter({ ...filters, listId })}
                onCommit={onCommit}
                authors={authors}
              />
            ) : null}
            {tab === "days" && snapshot.map.kind === "trip" ? (
              <DaysPanel snapshot={snapshot} pending={pending} onCommit={onCommit} onSelect={onSelect} />
            ) : null}
            {tab === "visited" ? <VisitedPanel snapshot={snapshot} stats={stats} onSelect={onSelect} /> : null}
          </div>
        </>
      )}
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" className="nav-tab flex-1 text-center text-sm" data-active={active ? "true" : undefined} onClick={onClick}>
      {children}
    </button>
  );
}

function SetupBanner({ missing, mode }: { missing: BootPayload["missing"]; mode: BootPayload["mode"] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-line bg-[#f8efe4] px-4 py-2 text-sm">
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
