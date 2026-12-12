"use client";

import { useEffect, useMemo } from "react";
import { APIProvider, AdvancedMarker, Map as GoogleMap, useMap } from "@vis.gl/react-google-maps";

import { EmojiPin } from "@/components/map/emoji-pin";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

export function GoogleAtlas({
  apiKey,
  mapId,
  places,
  lists,
  selectedId,
  onSelect,
  center,
}: {
  apiKey: string;
  mapId: string;
  places: PlaceRecord[];
  lists: ListRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  center: { lat: number; lng: number };
}) {
  const listById = useMemo(() => new globalThis.Map(lists.map((list) => [list.id, list])), [lists]);
  return (
    <APIProvider apiKey={apiKey}>
      <GoogleMap
        defaultCenter={center}
        defaultZoom={12}
        mapId={mapId}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
        clickableIcons={false}
        style={{ width: "100%", height: "100%" }}
      >
        <FitAndFollow places={places} selectedId={selectedId} />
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
                emoji={list?.emoji ?? "📍"}
                color={list?.color ?? "#0e6b63"}
                visited={place.visited}
                selected={place.id === selectedId}
              />
            </AdvancedMarker>
          );
        })}
      </GoogleMap>
    </APIProvider>
  );
}

function FitAndFollow({ places, selectedId }: { places: PlaceRecord[]; selectedId: string | null }) {
  const map = useMap();
  const placeKey = places.map((place) => place.id).join("|");
  useEffect(() => {
    if (!map || places.length === 0) return;
    if (places.length === 1) {
      map.setCenter({ lat: places[0].lat, lng: places[0].lng });
      map.setZoom(14);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const place of places) bounds.extend({ lat: place.lat, lng: place.lng });
    map.fitBounds(bounds, { top: 112, right: 48, bottom: 128, left: 48 });
  }, [map, placeKey, places]);

  useEffect(() => {
    if (!map || !selectedId) return;
    const place = places.find((item) => item.id === selectedId);
    if (place) map.panTo({ lat: place.lat, lng: place.lng });
  }, [map, places, selectedId]);

  return null;
}
