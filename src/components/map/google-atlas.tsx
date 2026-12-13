"use client";

import { useEffect, useMemo } from "react";
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";

import { EmojiPin } from "@/components/map/emoji-pin";
import { PersonAvatar } from "@/components/map/person-pin";
import type { PersonPin } from "@/lib/collab/model";
import { placePinEmoji } from "@/lib/places/taxonomy";
import type { MapRoute } from "@/lib/trips/route";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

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
}) {
  const listById = useMemo(() => new globalThis.Map(lists.map((list) => [list.id, list])), [lists]);
  const unset = isUnsetCenter(center) && places.length === 0;
  return (
    <APIProvider apiKey={apiKey}>
      <GoogleMap
        defaultCenter={center}
        defaultZoom={unset ? 2 : 12}
        mapId={mapId}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        zoomControlOptions={{ position: 7 }}
        clickableIcons={false}
        style={{ width: "100%", height: "100%" }}
      >
        <FitAndFollow places={places} selectedId={selectedId} center={center} placeQuery={placeQuery} route={route} />
        <RouteLine route={route} />
        {places.map((place) => {
          const list = listById.get(place.listId);
          return (
            <AdvancedMarker
              key={place.id}
              position={{ lat: place.lat, lng: place.lng }}
              onClick={() => onSelect(place.id)}
              title={place.name}
            >
              <EmojiPin
                emoji={placePinEmoji(place, list)}
                color={list?.color ?? "#0e6b63"}
                visited={place.visited}
                selected={place.id === selectedId}
              />
            </AdvancedMarker>
          );
        })}
        {route?.markers.map((marker) => (
          <AdvancedMarker key={marker.key} position={{ lat: marker.lat, lng: marker.lng }} title={marker.name}>
            <span data-route-stop={marker.name} className="grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-white shadow">
              {marker.label}
            </span>
          </AdvancedMarker>
        ))}
        {people.map((person) => (
          <AdvancedMarker
            key={person.userId}
            position={{ lat: person.lat, lng: person.lng }}
            onClick={() => onSelectPerson?.(person.userId)}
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
    </APIProvider>
  );
}

function FitAndFollow({
  places,
  selectedId,
  center,
  placeQuery,
  route,
}: {
  places: PlaceRecord[];
  selectedId: string | null;
  center: { lat: number; lng: number };
  placeQuery?: string | null;
  route: MapRoute | null;
}) {
  const map = useMap();
  const placeKey = places.map((place) => place.id).join("|");
  const routeKey = route?.line.map((point) => `${point.lat},${point.lng}`).join("|") ?? "";
  const focusLat = route?.focus?.lat ?? null;
  const focusLng = route?.focus?.lng ?? null;
  const centerLat = center.lat;
  const centerLng = center.lng;
  useEffect(() => {
    if (!map) return;
    if (focusLat != null && focusLng != null) {
      map.panTo({ lat: focusLat, lng: focusLng });
      map.setZoom(12);
      return;
    }
    const points = [
      ...(route?.line ?? []),
      ...places.map((place) => ({ lat: place.lat, lng: place.lng })),
    ];
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setCenter(points[0]);
      map.setZoom(13);
      return;
    }
    if (typeof google === "undefined" || !google.maps?.LatLngBounds) return;
    const bounds = new google.maps.LatLngBounds();
    for (const point of points) bounds.extend(point);
    map.fitBounds(bounds, { top: 140, right: 48, bottom: 128, left: 48 });
  }, [map, placeKey, places, route, routeKey, focusLat, focusLng]);

  useEffect(() => {
    if (!map || places.length > 0 || (route?.line.length ?? 0) > 0) return;
    const point = { lat: centerLat, lng: centerLng };
    if (!isUnsetCenter(point)) {
      map.setCenter(point);
      map.setZoom(12);
      return;
    }
    map.setCenter({ lat: 0, lng: 0 });
    map.setZoom(2);
    const query = placeQuery?.trim();
    if (!query) return;
    let cancelled = false;
    if (typeof google === "undefined" || !google.maps?.Geocoder) return;
    const geocoder = new google.maps.Geocoder();
    void geocoder.geocode({ address: query }, (results, status) => {
      if (cancelled || status !== "OK" || !results?.[0]?.geometry.location) return;
      const location = results[0].geometry.location;
      map.setCenter({ lat: location.lat(), lng: location.lng() });
      map.setZoom(11);
    });
    return () => {
      cancelled = true;
    };
  }, [map, places.length, centerLat, centerLng, placeQuery, route]);

  useEffect(() => {
    if (!map || !selectedId) return;
    const place = places.find((item) => item.id === selectedId);
    if (place) map.panTo({ lat: place.lat, lng: place.lng });
  }, [map, places, selectedId]);

  return null;
}

function RouteLine({ route }: { route: MapRoute | null }) {
  const map = useMap();
  const routeKey = route?.line.map((point) => `${point.lat},${point.lng}`).join("|") ?? "";
  useEffect(() => {
    if (!map || !route || route.line.length < 2) return;
    const line = new google.maps.Polyline({
      path: route.line,
      strokeOpacity: 0,
      icons: [
        {
          icon: { path: "M 0,-1 0,1", strokeOpacity: 1, strokeColor: "#0e6b63", scale: 3 },
          offset: "0",
          repeat: "14px",
        },
      ],
      map,
    });
    return () => line.setMap(null);
  }, [map, route, routeKey]);
  return null;
}

function isUnsetCenter(center: { lat: number; lng: number }) {
  return center.lat === 0 && center.lng === 0;
}
