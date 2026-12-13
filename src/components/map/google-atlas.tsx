"use client";

import { useEffect, useMemo } from "react";
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";

import { EmojiPin } from "@/components/map/emoji-pin";
import { PersonAvatar } from "@/components/map/person-pin";
import type { PersonPin } from "@/lib/collab/model";
import { placePinEmoji } from "@/lib/places/taxonomy";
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
        clickableIcons={false}
        style={{ width: "100%", height: "100%" }}
      >
        <FitAndFollow places={places} selectedId={selectedId} center={center} placeQuery={placeQuery} />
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
}: {
  places: PlaceRecord[];
  selectedId: string | null;
  center: { lat: number; lng: number };
  placeQuery?: string | null;
}) {
  const map = useMap();
  const placeKey = places.map((place) => place.id).join("|");
  const centerLat = center.lat;
  const centerLng = center.lng;
  useEffect(() => {
    if (!map || places.length === 0) return;
    if (places.length === 1) {
      map.setCenter({ lat: places[0].lat, lng: places[0].lng });
      map.setZoom(14);
      return;
    }
    if (typeof google === "undefined" || !google.maps?.LatLngBounds) return;
    const bounds = new google.maps.LatLngBounds();
    for (const place of places) bounds.extend({ lat: place.lat, lng: place.lng });
    map.fitBounds(bounds, { top: 112, right: 48, bottom: 128, left: 48 });
  }, [map, placeKey, places]);

  useEffect(() => {
    if (!map || places.length > 0) return;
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
  }, [map, places.length, centerLat, centerLng, placeQuery]);

  useEffect(() => {
    if (!map || !selectedId) return;
    const place = places.find((item) => item.id === selectedId);
    if (place) map.panTo({ lat: place.lat, lng: place.lng });
  }, [map, places, selectedId]);

  return null;
}

function isUnsetCenter(center: { lat: number; lng: number }) {
  return center.lat === 0 && center.lng === 0;
}
