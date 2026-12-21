"use client";

import { useMemo } from "react";

import { Button } from "@/components/ui";
import { markVisitedAction, type ActionResult } from "@/lib/actions/atlas";
import type { AtlasBundle, AtlasSnapshot } from "@/lib/domain/types";
import { defaultTravelMode, googlePlaceDirectionsUrl } from "@/lib/maps/route";
import { choosePlanDay, tripTodayIso } from "@/lib/plan/dates";
import { scheduleDay } from "@/lib/plan/schedule";

export function TodayPanel({
  snapshot,
  pending,
  canEdit,
  onCommit,
  onSelect,
  onShare,
}: {
  snapshot: AtlasSnapshot;
  pending: boolean;
  canEdit: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle | null>>) => void;
  onSelect: (id: string) => void;
  onShare?: () => void;
}) {
  const today = tripTodayIso(snapshot.map.centerLng);
  const choice = choosePlanDay(snapshot.days, today);
  const day = choice.day;
  const places = useMemo(() => new Map(snapshot.places.map((place) => [place.id, place])), [snapshot.places]);
  if (!day) {
    return (
      <div className="p-4" data-today-panel>
        <h2 className="font-serif text-2xl">Today</h2>
        <p className="mt-2 text-sm text-muted">This trip has no days yet. Build a plan first.</p>
      </div>
    );
  }
  const stops = snapshot.stops.filter((stop) => stop.dayId === day.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const scheduled = scheduleDay({
    date: day.date,
    dayStart: day.dayStart ?? snapshot.map.planSettings?.dayStart ?? "08:30",
    transport: snapshot.map.planSettings?.transport ?? "walk_taxi",
    base: day.baseLat != null && day.baseLng != null ? { lat: day.baseLat, lng: day.baseLng } : null,
    stops: stops.flatMap((stop) => {
      const place = places.get(stop.placeId);
      return place
        ? [{ id: stop.id, lat: place.lat, lng: place.lng, weekdayHours: place.weekdayHours, timeLabel: stop.timeLabel, durationMin: stop.durationMin }]
        : [];
    }),
  });
  const nextIndex = stops.findIndex((stop) => !places.get(stop.placeId)?.visited);
  const nextStop = nextIndex >= 0 ? stops[nextIndex] : null;
  const nextPlace = nextStop ? places.get(nextStop.placeId) : null;
  const origin =
    nextIndex > 0
      ? places.get(stops[nextIndex - 1].placeId) ?? null
      : day.baseLat != null && day.baseLng != null
        ? { lat: day.baseLat, lng: day.baseLng }
        : null;
  const mode = nextPlace ? defaultTravelMode(nextPlace, origin) : "walking";
  const directions = nextPlace ? googlePlaceDirectionsUrl(nextPlace, mode) : null;
  const heading =
    choice.kind === "today"
      ? `Today · ${labelDate(day.date)}`
      : choice.kind === "next"
        ? `Next day · ${labelDate(day.date)}`
        : `Last day · ${labelDate(day.date)}`;
  const note =
    choice.kind === "next"
      ? "Today is before this trip. Showing the next planned day."
      : choice.kind === "last"
        ? "This trip’s dates have passed. Showing the last planned day."
        : null;

  return (
    <div className="space-y-4 p-4" data-today-panel>
      <div>
        <h2 className="font-serif text-2xl tracking-tight">{heading}</h2>
        <p className="text-sm text-muted">
          Day {day.dayNumber} of {snapshot.days.length}
          {day.title ? ` · ${day.title}` : ""}
        </p>
        {note ? <p className="mt-1 text-sm text-muted">{note}</p> : null}
        {onShare ? (
          <button type="button" className="mt-2 inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink" onClick={onShare}>
            Share this plan
          </button>
        ) : null}
        {canEdit ? null : <p className="mt-2 text-sm text-muted">Companions can follow Today. Editing stays with the host and editors.</p>}
      </div>
      {nextPlace && nextStop ? (
        <section className="rounded-3xl border border-line bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-accent">
            Next stop · {nextIndex + 1} of {stops.length}
          </p>
          <button type="button" className="mt-1 text-left" onClick={() => onSelect(nextPlace.id)}>
            <h3 className="font-serif text-2xl">{nextPlace.name}</h3>
          </button>
          <p className="text-sm text-muted">
            {nextStop.timeLabel || scheduled.find((item) => item.id === nextStop.id)?.plannedStart || "Time open"}
            {nextPlace.address ? ` · ${nextPlace.address}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {directions ? (
              <a className="inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink" href={directions} target="_blank" rel="noreferrer">
                Directions
              </a>
            ) : null}
            {canEdit ? (
              <Button
                variant="solid"
                className="min-h-11"
                disabled={pending}
                onClick={() =>
                  onCommit(
                    markVisitedAction(snapshot.map.id, {
                      placeId: nextPlace.id,
                      visited: true,
                      visitedOn: today,
                    }),
                  )
                }
              >
                Mark visited
              </Button>
            ) : (
              <p className="text-sm text-muted">Viewers can follow the plan. Editing stays with the people who can change this trip.</p>
            )}
          </div>
          <p className="mt-2 text-xs text-muted">Directions open in Google Maps. {mode === "walking" ? "This stop is a walk." : "This stop is a drive."}</p>
        </section>
      ) : (
        <p className="rounded-2xl bg-paper p-3 text-sm">Every stop on this day is marked visited.</p>
      )}
      <section>
        <h3 className="text-sm font-semibold">Rest of today</h3>
        <ul className="mt-2 space-y-1">
          {stops.map((stop, index) => {
            const place = places.get(stop.placeId);
            if (!place) return null;
            return (
              <li key={stop.id}>
                <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left" onClick={() => onSelect(place.id)}>
                  <span>
                    <span className="mr-2 text-xs text-muted">{index + 1}</span>
                    {place.name}
                  </span>
                  <span className="text-xs text-muted">{place.visited ? "Visited" : stop.timeLabel || scheduled.find((item) => item.id === stop.id)?.plannedStart}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function labelDate(iso: string | null): string {
  if (!iso) return "undated";
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));
}
