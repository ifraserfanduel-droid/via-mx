"use client";

import { useMemo, useRef, useState } from "react";

import { EmojiPin } from "@/components/map/emoji-pin";
import { PersonAvatar } from "@/components/map/person-pin";
import type { PersonPin } from "@/lib/collab/model";
import { placePinEmoji } from "@/lib/places/taxonomy";
import type { MapRoute } from "@/lib/trips/route";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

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
}) {
  const bounds = useMemo(() => {
    if (route?.focus) return boundsFor([route.focus], route.focus);
    return boundsFor(
      [...places, ...people.map((person) => ({ lat: person.lat, lng: person.lng })), ...(route?.line ?? [])],
      center,
    );
  }, [places, people, center, route]);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const listById = new Map(lists.map((list) => [list.id, list]));

  return (
    <div className="relative h-full w-full overflow-hidden chart-surface">
      <div
        className="absolute inset-0 cursor-grab chart-grid active:cursor-grabbing"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          setPan({
            x: drag.current.panX + event.clientX - drag.current.x,
            y: drag.current.panY + event.clientY - drag.current.y,
          });
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
      >
        <div
          className={
            layout === "app"
              ? "absolute left-4 right-16 top-[13.5rem] bottom-[52dvh] lg:inset-8"
              : "absolute inset-x-4 top-16 bottom-16"
          }
          style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "center" }}
        >
          {route && route.line.length >= 2 ? (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" data-route-line>
              <polyline
                points={route.line
                  .map((point) => {
                    const projected = project(point.lat, point.lng, bounds);
                    return `${projected.x},${projected.y}`;
                  })
                  .join(" ")}
                fill="none"
                stroke="#0e6b63"
                strokeWidth="0.7"
                strokeDasharray="1.6 1.4"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
          {route?.markers.map((marker) => {
            const point = project(marker.lat, marker.lng, bounds);
            return (
              <div
                key={marker.key}
                data-route-stop={marker.name}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
              >
                <span className="grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-white shadow">
                  {marker.label}
                </span>
              </div>
            );
          })}
          {places.map((place) => {
            const list = listById.get(place.listId);
            const point = project(place.lat, place.lng, bounds);
            return (
              <button
                key={place.id}
                type="button"
                className="absolute -translate-x-1/2 -translate-y-full"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onSelect(place.id)}
                aria-label={place.name}
                data-pin={place.name}
              >
                <EmojiPin
                  emoji={placePinEmoji(place, list)}
                  color={list?.color ?? "#0e6b63"}
                  visited={place.visited}
                  selected={place.id === selectedId}
                />
              </button>
            );
          })}
          {people.map((person) => {
            const point = project(person.lat, person.lng, bounds);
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
      <div
        className={`pointer-events-none absolute left-3 z-10 max-w-[16rem] rounded-2xl bg-card/90 px-3 py-2 text-xs text-muted shadow-sm backdrop-blur ${
          layout === "app" ? (route ? "bottom-[calc(48dvh+0.5rem)] lg:bottom-4" : "top-[12.5rem] lg:top-auto lg:bottom-4") : "bottom-3"
        }`}
      >
        Chart preview. Add a Google Maps key for the live map.
      </div>
      <div className={`absolute right-3 z-10 flex flex-col gap-2 ${layout === "app" ? "top-[12.5rem] lg:top-3" : "top-16"}`}>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-full bg-card shadow-md" onClick={() => setZoom((value) => Math.min(2.4, value + 0.2))} aria-label="Zoom in">
          +
        </button>
        <button type="button" className="grid h-11 w-11 place-items-center rounded-full bg-card shadow-md" onClick={() => setZoom((value) => Math.max(0.8, value - 0.2))} aria-label="Zoom out">
          −
        </button>
      </div>
    </div>
  );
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
