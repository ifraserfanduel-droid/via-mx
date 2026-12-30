"use client";

import type { SearchGroup } from "@via-mx/shared/domain/searches";
import { useEffect, useRef, useState } from "react";

import { MapLegend, mapLegendSlotClass } from "@/components/map/map-legend";
import type { MapFilters } from "@/lib/domain/filters";
import { ClusterBubble, PlacePin, RouteStopMark, pinAccessibleName } from "@/components/map/place-pin";
import { PersonAvatar } from "@/components/map/person-pin";
import { RecenterButton } from "@/components/map/recenter-button";
import { clusterItems, fanOffset, MAP_CLUSTER_RADIUS_PX } from "@/lib/icons/cluster";
import type { PersonPin } from "@/lib/collab/model";
import { pinProps } from "@/lib/places/pin-view";
import type { MapRoute } from "@/lib/trips/route";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";
import { focusFrame, type MapPlaceFocus } from "@/lib/maps/focus";

export function FallbackMap({
  places,
  lists,
  selectedId,
  onSelect,
  center,
  people = [],
  selectedPersonId = null,
  onSelectPerson,
  layout = "app",
  route = null,
  cameraKey = "map",
  focus = null,
  countryCode = null,
  pois = [],
  onPickPlace,
  onPickPoint,
  draft = null,
  quietId = null,
  stopOrders = {},
  legendPlaces,
  searches,
  filters,
  onFiltersChange,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  center: { lat: number; lng: number };
  people?: PersonPin[];
  selectedPersonId?: string | null;
  onSelectPerson?: (userId: string) => void;
  layout?: "app" | "public";
  route?: MapRoute | null;
  cameraKey?: string;
  focus?: MapPlaceFocus | null;
  countryCode?: string | null;
  pois?: { id: string; name: string; lat: number; lng: number }[];
  onPickPlace?: (placeId: string) => void;
  onPickPoint?: (point: { lat: number; lng: number }) => void;
  draft?: { lat: number; lng: number } | null;
  quietId?: string | null;
  stopOrders?: Record<string, { n: number; color: string }>;
  legendPlaces?: PlaceRecord[];
  searches?: readonly SearchGroup[];
  filters?: MapFilters;
  onFiltersChange?: (filters: MapFilters) => void;
}) {
  const [frame, setFrame] = useState(() => boundsFor(pinPoints(places, route), center));
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [trackedCamera, setTrackedCamera] = useState(cameraKey);
  const [trackedSelected, setTrackedSelected] = useState(selectedId);
  const focusKey = route ? route.focusKey : null;
  const [trackedFocus, setTrackedFocus] = useState<string | null>(focusKey);
  const [trackedPlaceFocus, setTrackedPlaceFocus] = useState<number | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [userHasInteracted, setUserHasInteracted] = useState(false);
  const [openCluster, setOpenCluster] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const press = useRef<{ x: number; y: number; moved: boolean; timer: number } | null>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const [cameraSize, setCameraSize] = useState({ w: 320, h: 320 });
  useEffect(() => {
    const node = cameraRef.current;
    if (!node) return;
    const update = () => setCameraSize({ w: Math.max(1, node.clientWidth), h: Math.max(1, node.clientHeight) });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  function markInteracted() {
    setUserHasInteracted(true);
  }
  function resetView(next: ReturnType<typeof boundsFor>) {
    setFrame(next);
    setPan({ x: 0, y: 0 });
    setZoom(1);
  }
  if (cameraKey !== trackedCamera) {
    setTrackedCamera(cameraKey);
    setTrackedSelected(selectedId);
    setTrackedFocus(focusKey);
    setTrackedPlaceFocus(focus?.nonce ?? null);
    setFocusedId(null);
    setUserHasInteracted(false);
    resetView(boundsFor(pinPoints(places, route), center));
  } else if (focus && focus.nonce !== trackedPlaceFocus) {
    setTrackedPlaceFocus(focus.nonce);
    setTrackedSelected(focus.placeId);
    setFocusedId(focus.placeId);
    setFrame(focusFrame(focus));
    setPan({ x: 0, y: 0 });
    setZoom(1);
  } else if (selectedId !== trackedSelected) {
    setTrackedSelected(selectedId);
    setFocusedId(null);
    if (selectedId && selectedId === quietId) {
      setFocusedId(null);
    } else {
      const place = selectedId ? places.find((item) => item.id === selectedId) : null;
      if (place) resetView(boundsFor([place], place));
    }
  } else if (focusKey !== trackedFocus) {
    const previous = trackedFocus;
    setTrackedFocus(focusKey);
    if (previous != null && focusKey != null && route) {
      if (route.focus) resetView(boundsFor([route.focus], route.focus));
      else resetView(boundsFor(pinPoints(places, route), center));
    }
  }
  function dropAt(clientX: number, clientY: number) {
    const node = cameraRef.current;
    if (!node || !onPickPoint) return;
    const rect = node.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    const lat = frame.north - y * (frame.north - frame.south);
    const lng = frame.west + x * (frame.east - frame.west);
    onPickPoint({ lat, lng });
  }
  const listById = new Map(lists.map((list) => [list.id, list]));
  const stick = new Set<string>();
  if (selectedId) stick.add(selectedId);
  if (focusedId) stick.add(focusedId);
  const clusters = clusterItems(
    places,
    (place) => {
      const point = project(place.lat, place.lng, frame);
      return { x: (point.x / 100) * cameraSize.w * zoom, y: (point.y / 100) * cameraSize.h * zoom };
    },
    MAP_CLUSTER_RADIUS_PX,
    stick,
  );

  return (
    <div
      className="relative h-full w-full overflow-hidden chart-surface"
      data-map-stage
      data-map-zoom={zoom.toFixed(1)}
      data-user-interacted={userHasInteracted ? "true" : "false"}
      data-map-focus={focusedId ?? ""}
    >
      <div
        className="absolute inset-0 cursor-grab chart-grid active:cursor-grabbing"
        onPointerDown={(event) => {
          const target = event.target as Element;
          if (target.closest("[data-pin], [data-poi], [data-draft-pin], button")) return;
          markInteracted();
          const timer = window.setTimeout(() => {
            if (!press.current || press.current.moved) return;
            press.current.moved = true;
            dropAt(event.clientX, event.clientY);
          }, 480);
          press.current = { x: event.clientX, y: event.clientY, moved: false, timer };
          drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onWheel={(event) => {
          markInteracted();
          const step = event.deltaY > 0 ? -0.08 : 0.08;
          setZoom((value) => Math.min(2.4, Math.max(0.8, value + step)));
        }}
        onPointerMove={(event) => {
          if (!drag.current || !press.current) return;
          const dx = event.clientX - press.current.x;
          const dy = event.clientY - press.current.y;
          if (Math.hypot(dx, dy) <= 8) return;
          press.current.moved = true;
          window.clearTimeout(press.current.timer);
          setPan({
            x: drag.current.panX + event.clientX - drag.current.x,
            y: drag.current.panY + event.clientY - drag.current.y,
          });
        }}
        onPointerUp={(event) => {
          const info = press.current;
          press.current = null;
          drag.current = null;
          if (!info || !onPickPoint) return;
          window.clearTimeout(info.timer);
          if (!info.moved) dropAt(event.clientX, event.clientY);
        }}
        onPointerCancel={() => {
          if (press.current) window.clearTimeout(press.current.timer);
          press.current = null;
          drag.current = null;
        }}
      >
        <div
          className={
            layout === "app"
              ? focusedId
                ? "absolute left-4 right-16 top-24 bottom-[calc(7.5rem+1rem)] lg:inset-8"
                : "absolute left-4 right-16 top-[13.5rem] bottom-[52dvh] lg:inset-8"
              : "absolute inset-x-4 top-16 bottom-16"
          }
          data-map-camera
          ref={cameraRef}
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "center" }}
        >
          {route && route.line.length >= 2 ? (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" data-route-line>
              {(route.strokes?.length ? route.strokes : [{ key: "trip", points: route.line, color: "#0e6b63", dashed: true, dasharray: "4 3" }]).map((stroke) => (
                <polyline
                  key={stroke.key}
                  points={stroke.points
                    .map((point) => {
                      const projected = project(point.lat, point.lng, frame);
                      return `${projected.x},${projected.y}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke={stroke.color}
                  strokeWidth="2"
                  strokeDasharray={stroke.dashed ? "4 3" : undefined}
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            </svg>
          ) : null}
          {route?.markers.map((marker) => {
            const point = project(marker.lat, marker.lng, frame);
            return (
              <div
                key={marker.key}
                data-route-stop={marker.name}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
              >
                <RouteStopMark label={marker.label} glyph={marker.glyph} />
              </div>
            );
          })}
          {clusters.map((cluster) => {
            const point = project(cluster.lat, cluster.lng, frame);
            if (cluster.members.length > 1 && cluster.id !== openCluster) {
              const first = cluster.members[0];
              const model = pinProps(first, listById.get(first.listId), countryCode);
              return (
                <button
                  key={cluster.id}
                  type="button"
                  className="absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: `${point.x}%`, top: `${point.y}%` }}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => setOpenCluster(cluster.id)}
                  aria-label={`${cluster.members.length} places`}
                  data-pin-cluster={cluster.members.length}
                >
                  <ClusterBubble count={cluster.members.length} icon={model.icon} />
                </button>
              );
            }
            return cluster.members.map((place, index) => {
              const list = listById.get(place.listId);
              const placePoint = project(place.lat, place.lng, frame);
              const offset = cluster.members.length > 1 ? fanOffset(index, cluster.members.length) : { x: 0, y: 0 };
              const model = pinProps(place, list, countryCode);
              return (
                <button
                  key={place.id}
                  type="button"
                  className="absolute -translate-x-1/2 -translate-y-full"
                  style={{ left: `${placePoint.x}%`, top: `${placePoint.y}%`, transform: `translate(calc(-50% + ${offset.x}px), calc(-100% + ${offset.y}px))` }}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => onSelect(place.id)}
                  aria-label={pinAccessibleName(place.name, model.slices, { visited: place.visited, selected: place.id === selectedId })}
                  data-pin={place.name}
                >
                  <PlacePin
                    slices={model.slices}
                    recipe={model.recipe}
                    name={place.name}
                    visited={place.visited}
                    selected={place.id === selectedId}
                    pulse={place.id === focusedId}
                    label={place.id === focusedId ? place.name : null}
                    order={stopOrders[place.id] ?? null}
                  />
                </button>
              );
            });
          })}
          {pois.map((poi) => {
            const point = project(poi.lat, poi.lng, frame);
            return (
              <button
                key={poi.id}
                type="button"
                data-poi={poi.name}
                aria-label={poi.name}
                className="absolute grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onPickPlace?.(poi.id)}
              >
                <span className="h-3.5 w-3.5 rounded-full border-2 border-white bg-[#E54877] shadow" />
              </button>
            );
          })}
          {draft ? (
            <div
              data-draft-pin
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
              style={{ left: `${project(draft.lat, draft.lng, frame).x}%`, top: `${project(draft.lat, draft.lng, frame).y}%` }}
            >
              <span className="grid h-11 w-11 place-items-center">
                <span className="h-4 w-4 rounded-full border-2 border-white bg-ink shadow" />
              </span>
            </div>
          ) : null}
          {people.map((person) => {
            const point = project(person.lat, person.lng, frame);
            return (
              <button
                key={person.userId}
                type="button"
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onSelectPerson?.(person.userId)}
                aria-label={person.name}
              >
                <PersonAvatar
                  name={person.name}
                  initials={person.initials}
                  color={person.color}
                  live={person.isLive}
                  selected={person.userId === selectedPersonId}
                />
              </button>
            );
          })}
        </div>
      </div>
      <div className={`${mapLegendSlotClass(layout)} flex flex-col items-start gap-2`}>
        <div className="pointer-events-none max-w-[9.5rem] rounded-2xl bg-card/90 px-3 py-2 text-xs text-muted shadow-sm backdrop-blur">
          Chart preview. Add a Google Maps key for the live map.
        </div>
        <MapLegend
          places={legendPlaces ?? places}
          searches={searches}
          lists={lists}
          countryCode={countryCode}
          filters={filters}
          onFiltersChange={onFiltersChange}
        />
      </div>
      <div
        className={`absolute right-3 z-30 flex flex-col gap-2 ${layout === "app" ? "top-[4.75rem] lg:top-3" : "top-16"}`}
        data-map-zoom-stack
      >
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-full bg-card shadow-md"
          onClick={() => {
            markInteracted();
            setZoom((value) => Math.min(2.4, value + 0.2));
          }}
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          className="grid h-11 w-11 place-items-center rounded-full bg-card shadow-md"
          onClick={() => {
            markInteracted();
            setZoom((value) => Math.max(0.8, value - 0.2));
          }}
          aria-label="Zoom out"
        >
          −
        </button>
        <RecenterButton
          onFit={() => {
            setFrame(boundsFor(pinPoints(places, route), center));
            setPan({ x: 0, y: 0 });
            setZoom(1);
          }}
          onLocate={(point) => {
            setFrame(boundsFor([point], point));
            setPan({ x: 0, y: 0 });
            setZoom(1);
          }}
        />
      </div>
    </div>
  );
}

function pinPoints(places: { lat: number; lng: number }[], route: MapRoute | null) {
  return [...places.map((place) => ({ lat: place.lat, lng: place.lng })), ...(route?.line ?? [])];
}

function boundsFor(places: { lat: number; lng: number }[], center: { lat: number; lng: number }) {
  if (places.length === 0 && center.lat === 0 && center.lng === 0) {
    return { north: 75, south: -75, east: 180, west: -180 };
  }
  const points = places.length > 0 ? places : [{ lat: center.lat, lng: center.lng }];
  let north = Math.max(...points.map((point) => point.lat));
  let south = Math.min(...points.map((point) => point.lat));
  let east = Math.max(...points.map((point) => point.lng));
  let west = Math.min(...points.map((point) => point.lng));
  if (north - south < 0.02) {
    north += 0.02;
    south -= 0.02;
  }
  if (east - west < 0.02) {
    east += 0.02;
    west -= 0.02;
  }
  const padY = (north - south) * 0.18;
  const padX = (east - west) * 0.18;
  return { north: north + padY, south: south - padY, east: east + padX, west: west - padX };
}

function project(lat: number, lng: number, bounds: { north: number; south: number; east: number; west: number }) {
  return {
    x: ((lng - bounds.west) / (bounds.east - bounds.west)) * 100,
    y: ((bounds.north - lat) / (bounds.north - bounds.south)) * 100,
  };
}
