"use client";

import type { SearchGroup } from "@via-mx/shared/domain/searches";
import { useEffect, useMemo, useRef, useState } from "react";
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";

import { MapLegend, mapLegendSlotClass } from "@/components/map/map-legend";
import type { MapFilters } from "@/lib/domain/filters";
import { ClusterBubble, PlacePin, RouteStopMark, pinAccessibleName } from "@/components/map/place-pin";
import { PersonAvatar } from "@/components/map/person-pin";
import { RecenterButton } from "@/components/map/recenter-button";
import { clusterItems, fanOffset, GOOGLE_UNCLUSTER_ZOOM, MAP_CLUSTER_RADIUS_PX } from "@/lib/icons/cluster";
import { usePaletteMapId } from "@/lib/maps/palette-map-id";
import type { PersonPin } from "@/lib/collab/model";
import { pinProps } from "@/lib/places/pin-view";
import type { MapRoute } from "@/lib/trips/route";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";
import type { MapPlaceFocus } from "@/lib/maps/focus";

export function GoogleAtlas({
  apiKey,
  mapId,
  places,
  lists,
  selectedId,
  onSelect,
  center,
  placeQuery,
  people = [],
  selectedPersonId = null,
  onSelectPerson,
  route = null,
  stopOrders = {},
  cameraKey,
  focus = null,
  layout = "app",
  countryCode = null,
  onPickPlace,
  onPickPoint,
  draft = null,
  quietId = null,
  legendPlaces,
  searches,
  filters,
  onFiltersChange,
}: {
  apiKey: string;
  mapId: string;
  places: PlaceRecord[];
  lists: ListRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  center: { lat: number; lng: number };
  placeQuery?: string | null;
  people?: PersonPin[];
  selectedPersonId?: string | null;
  onSelectPerson?: (userId: string) => void;
  route?: MapRoute | null;
  stopOrders?: Record<string, { n: number; color: string }>;
  cameraKey: string;
  focus?: MapPlaceFocus | null;
  layout?: "app" | "public";
  countryCode?: string | null;
  onPickPlace?: (placeId: string) => void;
  onPickPoint?: (point: { lat: number; lng: number }) => void;
  draft?: { lat: number; lng: number } | null;
  quietId?: string | null;
  legendPlaces?: PlaceRecord[];
  searches?: readonly SearchGroup[];
  filters?: MapFilters;
  onFiltersChange?: (filters: MapFilters) => void;
}) {
  const ignoreMapClick = useRef(false);
  const unset = isUnsetCenter(center) && places.length === 0;
  const paletteMapId = usePaletteMapId(mapId);
  return (
    <APIProvider apiKey={apiKey}>
      <div className="relative h-full w-full">
      <GoogleMap
        key={paletteMapId}
        defaultCenter={center}
        defaultZoom={unset ? 2 : 12}
        mapId={paletteMapId}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        zoomControlOptions={{ position: 8 }}
        clickableIcons={Boolean(onPickPlace)}
        onClick={(event) => {
          if (ignoreMapClick.current) {
            ignoreMapClick.current = false;
            if (event.detail.placeId) event.stop();
            return;
          }
          if (event.detail.placeId && onPickPlace) {
            event.stop();
            onPickPlace(event.detail.placeId);
            return;
          }
          if (event.detail.latLng && onPickPoint) onPickPoint(event.detail.latLng);
        }}
        style={{ width: "100%", height: "100%" }}
      >
        <FitAndFollow places={places} selectedId={selectedId} center={center} placeQuery={placeQuery} route={route} cameraKey={cameraKey} focus={focus} quietId={quietId} placesOnly={Boolean(filters?.onlyNew || filters?.searches.length)} />
        <HoldToDrop onPickPoint={onPickPoint} />
        <div className={`absolute right-3 z-30 ${layout === "app" ? "top-[7.75rem]" : "top-[10.75rem]"}`}>
          <MapRecenter places={places} route={route} />
        </div>
        <RouteLine route={route} />
        <ClusteredPlaces
          places={places}
          lists={lists}
          selectedId={selectedId}
          countryCode={countryCode}
          stopOrders={stopOrders}
          focusId={focus?.placeId ?? null}
          onSelect={(id) => {
            ignoreMapClick.current = true;
            onSelect(id);
          }}
        />
        {route?.markers.map((marker) => (
          <AdvancedMarker key={marker.key} position={{ lat: marker.lat, lng: marker.lng }} title={marker.name}>
            <span data-route-stop={marker.name}>
              <RouteStopMark label={marker.label} glyph={marker.glyph} />
            </span>
          </AdvancedMarker>
        ))}
        {draft ? (
          <AdvancedMarker position={draft}>
            <span data-draft-pin className="grid h-11 w-11 place-items-center">
              <span className="h-4 w-4 rounded-full border-2 border-white bg-[#E54877] shadow" />
            </span>
          </AdvancedMarker>
        ) : null}
        {people.map((person) => (
          <AdvancedMarker
            key={person.userId}
            position={{ lat: person.lat, lng: person.lng }}
            onClick={() => {
              ignoreMapClick.current = true;
              onSelectPerson?.(person.userId);
            }}
            title={person.name}
          >
            <PersonAvatar
              name={person.name}
              initials={person.initials}
              color={person.color}
              live={person.isLive}
              selected={person.userId === selectedPersonId}
            />
          </AdvancedMarker>
        ))}
      </GoogleMap>
      <div className={mapLegendSlotClass(layout)}>
        <MapLegend
          places={legendPlaces ?? places}
          searches={searches}
          lists={lists}
          countryCode={countryCode}
          filters={filters}
          onFiltersChange={onFiltersChange}
        />
      </div>
      </div>
    </APIProvider>
  );
}

function ClusteredPlaces({
  places,
  lists,
  selectedId,
  countryCode,
  stopOrders = {},
  focusId,
  onSelect,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  selectedId: string | null;
  countryCode: string | null;
  stopOrders?: Record<string, { n: number; color: string }>;
  focusId: string | null;
  onSelect: (id: string) => void;
}) {
  const map = useMap();
  const [view, setView] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    if (!map) return;
    const listener = map.addListener("idle", () => setView((value) => value + 1));
    return () => listener.remove();
  }, [map]);
  const listById = useMemo(() => new globalThis.Map(lists.map((list) => [list.id, list])), [lists]);
  const clusters = useMemo(() => {
    void view;
    const zoom = map?.getZoom() ?? 12;
    const stick = new Set<string>();
    if (selectedId) stick.add(selectedId);
    if (focusId) stick.add(focusId);
    if (!map || zoom >= GOOGLE_UNCLUSTER_ZOOM) {
      return places.map((place) => ({ id: place.id, lat: place.lat, lng: place.lng, members: [place] }));
    }
    return clusterItems(places, (place) => projectOnMap(map, place.lat, place.lng), MAP_CLUSTER_RADIUS_PX, stick);
  }, [places, map, view, selectedId, focusId]);
  return (
    <>
      {clusters.map((cluster) => {
        if (cluster.members.length > 1 && cluster.id !== openId) {
          const first = cluster.members[0];
          const model = pinProps(first, listById.get(first.listId), countryCode);
          return (
            <AdvancedMarker
              key={cluster.id}
              position={{ lat: cluster.lat, lng: cluster.lng }}
              zIndex={2}
              title={`${cluster.members.length} places`}
              onClick={() => setOpenId(cluster.id)}
            >
              <ClusterBubble count={cluster.members.length} icon={model.icon} />
            </AdvancedMarker>
          );
        }
        return cluster.members.map((place, index) => {
          const model = pinProps(place, listById.get(place.listId), countryCode);
          const offset = cluster.members.length > 1 ? fanOffset(index, cluster.members.length) : { x: 0, y: 0 };
          const focused = focusId === place.id;
          return (
            <AdvancedMarker
              key={place.id}
              position={{ lat: place.lat, lng: place.lng }}
              zIndex={place.id === selectedId || focused ? 8 : 1}
              title={pinAccessibleName(place.name, model.slices, { visited: place.visited, selected: place.id === selectedId })}
              onClick={() => onSelect(place.id)}
            >
              <span style={{ transform: `translate(${offset.x}px, ${offset.y}px)` }}>
                <PlacePin
                  slices={model.slices}
                  recipe={model.recipe}
                  name={place.name}
                  visited={place.visited}
                  selected={place.id === selectedId}
                  pulse={focused}
                  label={focused ? place.name : null}
                  order={stopOrders[place.id] ?? null}
                />
              </span>
            </AdvancedMarker>
          );
        });
      })}
    </>
  );
}

function projectOnMap(map: google.maps.Map, lat: number, lng: number): { x: number; y: number } | null {
  const projection = map.getProjection();
  const bounds = map.getBounds();
  if (!projection || !bounds) return null;
  const scale = 2 ** (map.getZoom() ?? 0);
  const world = projection.fromLatLngToPoint(new google.maps.LatLng(lat, lng));
  const southWest = projection.fromLatLngToPoint(bounds.getSouthWest());
  const northEast = projection.fromLatLngToPoint(bounds.getNorthEast());
  if (!world || !southWest || !northEast) return null;
  return { x: (world.x - southWest.x) * scale, y: (world.y - northEast.y) * scale };
}

function MapRecenter({ places, route }: { places: PlaceRecord[]; route: MapRoute | null }) {
  const map = useMap();
  return (
    <RecenterButton
      onFit={() => {
        if (map) moveToPoints(map, pinPoints(places, route), true);
      }}
      onLocate={(point) => {
        if (!map) return;
        moveToPoints(map, [point], false);
      }}
    />
  );
}

function FitAndFollow({
  places,
  selectedId,
  center,
  placeQuery,
  route,
  cameraKey,
  focus,
  quietId,
  placesOnly,
}: {
  places: PlaceRecord[];
  selectedId: string | null;
  center: { lat: number; lng: number };
  placeQuery?: string | null;
  route: MapRoute | null;
  cameraKey: string;
  focus: MapPlaceFocus | null;
  quietId: string | null;
  placesOnly: boolean;
}) {
  const map = useMap();
  const placesRef = useRef(places);
  const routeRef = useRef(route);
  const centerRef = useRef(center);
  const queryRef = useRef(placeQuery);
  const userHasInteracted = useRef(false);
  const moving = useRef(false);
  const moveGeneration = useRef(0);
  const fittedFor = useRef<string | null>(null);
  const selectedRef = useRef(selectedId);
  const placesOnlyRef = useRef(false);
  const seenSelected = useRef(selectedId);
  const seenPlaceFocus = useRef<number | null>(null);
  useEffect(() => {
    placesRef.current = places;
    routeRef.current = route;
    centerRef.current = center;
    queryRef.current = placeQuery;
    selectedRef.current = selectedId;
    placesOnlyRef.current = placesOnly;
  }, [places, route, center, placeQuery, selectedId, placesOnly]);
  const seenFocus = useRef<string | null>(route ? route.focusKey : null);
  const focusKey = route ? route.focusKey : null;

  useEffect(() => {
    if (!map) return;
    const mark = () => {
      if (!moving.current) userHasInteracted.current = true;
    };
    const drag = map.addListener("dragstart", mark);
    const zoom = map.addListener("zoom_changed", mark);
    return () => {
      drag.remove();
      zoom.remove();
    };
  }, [map]);

  useEffect(() => {
    userHasInteracted.current = false;
    fittedFor.current = null;
    seenSelected.current = selectedRef.current;
    seenFocus.current = routeRef.current ? routeRef.current.focusKey : null;
  }, [cameraKey]);

  useEffect(() => {
    if (!map || fittedFor.current === cameraKey || userHasInteracted.current) return;
    const currentPlaces = placesRef.current;
    const currentRoute = routeRef.current;
    // A chosen search zooms to its own places, not the whole trip route.
    const points = pinPoints(currentPlaces, placesOnlyRef.current ? null : currentRoute);
    if (points.length > 0) {
      moveToPoints(map, points, true, moving, 13, moveGeneration);
      fittedFor.current = cameraKey;
      return;
    }
    const point = centerRef.current;
    if (!isUnsetCenter(point)) {
      moveToPoints(map, [point], false, moving, 13, moveGeneration);
      fittedFor.current = cameraKey;
      return;
    }
    moveToPoints(map, [{ lat: 0, lng: 0 }], false, moving, 2, moveGeneration);
    fittedFor.current = cameraKey;
    const query = queryRef.current?.trim();
    if (!query || typeof google === "undefined" || !google.maps?.Geocoder) return;
    let cancelled = false;
    const geocoder = new google.maps.Geocoder();
    void geocoder.geocode({ address: query }, (results, status) => {
      if (cancelled || userHasInteracted.current || status !== "OK" || !results?.[0]?.geometry.location) return;
      const location = results[0].geometry.location;
      moveToPoints(map, [{ lat: location.lat(), lng: location.lng() }], false, moving, 11, moveGeneration);
    });
    return () => {
      cancelled = true;
    };
  }, [map, cameraKey]);

  useEffect(() => {
    if (!map || seenSelected.current === selectedId) return;
    seenSelected.current = selectedId;
    if (!selectedId || selectedId === quietId) return;
    const place = placesRef.current.find((item) => item.id === selectedId);
    if (!place) return;
    moveToPoints(map, [{ lat: place.lat, lng: place.lng }], false, moving, 14, moveGeneration);
  }, [map, selectedId, quietId]);

  useEffect(() => {
    if (!map || !focus || seenPlaceFocus.current === focus.nonce) return;
    seenPlaceFocus.current = focus.nonce;
    seenSelected.current = focus.placeId;
    focusOnPlace(map, focus, moving, moveGeneration);
  }, [map, focus]);

  useEffect(() => {
    if (!map || seenFocus.current === focusKey) return;
    const previous = seenFocus.current;
    seenFocus.current = focusKey;
    const currentRoute = routeRef.current;
    if (previous == null || focusKey == null || !currentRoute) return;
    if (currentRoute.focus) {
      moveToPoints(map, [currentRoute.focus], false, moving, 12, moveGeneration);
      return;
    }
    moveToPoints(map, pinPoints(placesRef.current, currentRoute), true, moving, 13, moveGeneration);
  }, [map, focusKey]);

  return null;
}

function focusOnPlace(
  map: google.maps.Map,
  place: { lat: number; lng: number },
  moving: { current: boolean },
  generation: { current: number },
) {
  const token = ++generation.current;
  moving.current = true;
  const finish = () => {
    if (generation.current !== token) return;
    moving.current = false;
  };
  const idle = map.addListener("idle", () => {
    idle.remove();
    finish();
  });
  window.setTimeout(finish, 900);
  map.setCenter(place);
  map.setZoom(16);
  const offset = window.matchMedia("(max-width: 1023px)").matches ? 60 : 0;
  if (offset > 0) {
    window.requestAnimationFrame(() => {
      if (generation.current !== token) return;
      map.panBy(0, offset);
    });
  }
}

function pinPoints(places: PlaceRecord[], route: MapRoute | null) {
  return [...places.map((place) => ({ lat: place.lat, lng: place.lng })), ...(route?.line ?? [])];
}

function moveToPoints(
  map: google.maps.Map,
  points: { lat: number; lng: number }[],
  fit: boolean,
  moving?: { current: boolean },
  zoom = 13,
  generation?: { current: number },
) {
  if (points.length === 0) return;
  const token = generation ? ++generation.current : 0;
  if (moving) moving.current = true;
  const finish = () => {
    if (generation && generation.current !== token) return;
    if (moving) moving.current = false;
  };
  if (moving) {
    const idle = map.addListener("idle", () => {
      idle.remove();
      finish();
    });
    window.setTimeout(finish, 800);
  }
  if (fit && points.length > 1 && typeof google !== "undefined" && google.maps?.LatLngBounds) {
    const bounds = new google.maps.LatLngBounds();
    for (const point of points) bounds.extend(point);
    map.fitBounds(bounds, { top: 140, right: 48, bottom: 128, left: 48 });
    return;
  }
  map.setCenter(points[0]);
  map.setZoom(points.length === 1 && fit ? 13 : zoom);
}

function RouteLine({ route }: { route: MapRoute | null }) {
  const map = useMap();
  const routeRef = useRef(route);
  const routeKey = route?.focusKey || route?.line.map((point) => `${point.lat},${point.lng}`).join("|") || "";
  useEffect(() => {
    routeRef.current = route;
  }, [route]);
  useEffect(() => {
    const current = routeRef.current;
    if (!map || !current || current.line.length < 2) return;
    const strokes = current.strokes?.length
      ? current.strokes
      : [{ key: "trip", points: current.line, color: "#0e6b63", dashed: true, dasharray: "6 5" }];
    const lines = strokes.map(
      (stroke) =>
        new google.maps.Polyline({
          path: stroke.points,
          strokeColor: stroke.color,
          strokeOpacity: stroke.dashed ? 0 : 0.9,
          strokeWeight: 3,
          icons: stroke.dashed
            ? [{ icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: stroke.color, scale: 3 }, offset: "0", repeat: "14px" }]
            : undefined,
          map,
        }),
    );
    return () => lines.forEach((line) => line.setMap(null));
  }, [map, routeKey]);
  return null;
}

function HoldToDrop({ onPickPoint }: { onPickPoint?: (point: { lat: number; lng: number }) => void }) {
  const map = useMap();
  const onPickRef = useRef(onPickPoint);
  const canDrop = Boolean(onPickPoint);
  useEffect(() => {
    onPickRef.current = onPickPoint;
  }, [onPickPoint]);
  useEffect(() => {
    if (!map || !canDrop) return;
    const node = map.getDiv();
    const overlay = new google.maps.OverlayView();
    overlay.onAdd = () => {};
    overlay.draw = () => {};
    overlay.setMap(map);
    let timer = 0;
    let startX = 0;
    let startY = 0;
    let held = false;
    function pointFrom(event: PointerEvent) {
      const projection = overlay.getProjection();
      if (!projection) return null;
      const rect = node.getBoundingClientRect();
      const latLng = projection.fromContainerPixelToLatLng(
        new google.maps.Point(event.clientX - rect.left, event.clientY - rect.top),
      );
      return latLng ? { lat: latLng.lat(), lng: latLng.lng() } : null;
    }
    function onDown(event: PointerEvent) {
      if (!onPickRef.current) return;
      const target = event.target as Element | null;
      if (target?.closest("[data-pin], [data-draft-pin], button")) return;
      startX = event.clientX;
      startY = event.clientY;
      held = false;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        held = true;
        const point = pointFrom(event);
        if (point) onPickRef.current?.(point);
      }, 480);
    }
    function onMove(event: PointerEvent) {
      if (Math.hypot(event.clientX - startX, event.clientY - startY) > 10) window.clearTimeout(timer);
    }
    function onUp() {
      window.clearTimeout(timer);
      if (held) {
        const stop = (event: Event) => {
          event.stopPropagation();
          node.removeEventListener("click", stop, true);
        };
        node.addEventListener("click", stop, true);
      }
    }
    node.addEventListener("pointerdown", onDown);
    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerup", onUp);
    node.addEventListener("pointercancel", onUp);
    return () => {
      window.clearTimeout(timer);
      overlay.setMap(null);
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerup", onUp);
      node.removeEventListener("pointercancel", onUp);
    };
  }, [map, canDrop]);
  return null;
}

function isUnsetCenter(center: { lat: number; lng: number }) {
  return center.lat === 0 && center.lng === 0;
}
