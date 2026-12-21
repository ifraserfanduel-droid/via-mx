"use client";

import { useState } from "react";

import { Button, controlClass } from "@/components/ui";
import { addStopAction, deleteDayAction, moveStopAction, removeStopAction, upsertDayAction, type ActionResult } from "@/lib/actions/atlas";
import { googleDirectionsUrl } from "@/lib/maps/route";
import type { AtlasBundle, AtlasSnapshot, TravelMode } from "@/lib/domain/types";

export function DaysPanel({
  snapshot,
  pending,
  onCommit,
  onSelect,
}: {
  snapshot: AtlasSnapshot;
  pending: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  onSelect: (id: string) => void;
}) {
  const [dayId, setDayId] = useState(snapshot.days[0]?.id ?? "");
  const [placeId, setPlaceId] = useState(snapshot.places[0]?.id ?? "");
  const [timeLabel, setTimeLabel] = useState("");
  const [mode, setMode] = useState<TravelMode>("walking");
  const active = snapshot.days.find((day) => day.id === dayId) ?? snapshot.days[0];
  const stops = active
    ? snapshot.stops.filter((stop) => stop.dayId === active.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];

  function move(index: number, direction: -1 | 1) {
    if (!active) return;
    const next = stops.map((stop) => stop.id);
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onCommit(moveStopAction(snapshot.map.id, active.id, next));
  }

  function openRoute() {
    if (!active) return;
    const points = stops.flatMap((stop) => {
      const place = snapshot.places.find((item) => item.id === stop.placeId);
      return place ? [{ lat: place.lat, lng: place.lng, name: place.name }] : [];
    });
    const route = googleDirectionsUrl(points, mode);
    window.open(route.url, "_blank", "noopener,noreferrer");
  }

  return (
    <div className="space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-serif text-xl">Days</h3>
        <Button
          variant="line"
          className="h-9"
          disabled={pending}
          onClick={() => {
            const dayNumber = snapshot.days.reduce((max, day) => Math.max(max, day.dayNumber), 0) + 1;
            onCommit(upsertDayAction(snapshot.map.id, { dayNumber, title: `Day ${dayNumber}` }));
          }}
        >
          Add day
        </Button>
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {snapshot.days.map((day) => (
          <button
            key={day.id}
            type="button"
            className={`h-10 shrink-0 rounded-full px-3 text-sm ${day.id === active?.id ? "bg-accent text-accent-ink" : "bg-paper-2"}`}
            onClick={() => setDayId(day.id)}
          >
            Day {day.dayNumber}
          </button>
        ))}
      </div>
      {active ? (
        <>
          <p className="text-sm text-muted">{active.date ? active.date : "No date"}{active.title ? ` · ${active.title}` : ""}</p>
          <ol className="space-y-2">
            {stops.map((stop, index) => {
              const place = snapshot.places.find((item) => item.id === stop.placeId);
              if (!place) return null;
              return (
                <li key={stop.id} className="rounded-2xl border border-line p-3">
                  <button type="button" className="text-left" onClick={() => onSelect(place.id)}>
                    <span className="block text-xs text-muted">{stop.timeLabel ?? "Unscheduled"}</span>
                    <span className="font-medium">{place.name}</span>
                  </button>
                  <div className="mt-2 flex gap-2">
                    <Button variant="ghost" className="h-9 px-3" disabled={pending || index === 0} onClick={() => move(index, -1)} aria-label="Move stop earlier">
                      Up
                    </Button>
                    <Button variant="ghost" className="h-9 px-3" disabled={pending || index === stops.length - 1} onClick={() => move(index, 1)} aria-label="Move stop later">
                      Down
                    </Button>
                    <Button variant="danger" className="h-9 px-3" disabled={pending} onClick={() => onCommit(removeStopAction(snapshot.map.id, stop.id))}>
                      Remove
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          <form
            className="space-y-2 rounded-2xl bg-paper p-3"
            onSubmit={(event) => {
              event.preventDefault();
              onCommit(addStopAction(snapshot.map.id, { dayId: active.id, placeId, timeLabel }));
              setTimeLabel("");
            }}
          >
            <p className="text-sm font-medium">Add a saved place</p>
            <select className={controlClass} value={placeId} onChange={(event) => setPlaceId(event.target.value)} aria-label="Place">
              {snapshot.places.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
            <input className={controlClass} value={timeLabel} onChange={(event) => setTimeLabel(event.target.value)} placeholder="Time, such as 09:30" aria-label="Time" />
            <Button type="submit" disabled={pending || !placeId}>
              Add stop
            </Button>
          </form>
          <div className="flex flex-wrap items-center gap-2">
            <select className={`${controlClass} w-auto`} value={mode} onChange={(event) => setMode(event.target.value as TravelMode)} aria-label="Travel mode">
              <option value="walking">Walking</option>
              <option value="driving">Driving</option>
              <option value="transit">Transit</option>
            </select>
            <Button disabled={stops.length === 0} onClick={openRoute}>
              Open route in Google Maps
            </Button>
          </div>
          <Button variant="danger" disabled={pending} onClick={() => onCommit(deleteDayAction(snapshot.map.id, active.id))}>
            Delete this day
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted">Add Day 1 to start an itinerary.</p>
      )}
    </div>
  );
}
