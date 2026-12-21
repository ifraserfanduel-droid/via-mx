"use client";

import { useState } from "react";

import {
  applePlaceDirectionsUrl,
  defaultTravelMode,
  googlePlaceDirectionsUrl,
  offerAppleMapsChoice,
} from "@/lib/maps/route";
import { googlePlaceUrl } from "@/lib/domain/text";
import type { PlaceRecord, TravelMode } from "@/lib/domain/types";

const MODES: { id: TravelMode; label: string }[] = [
  { id: "walking", label: "Walk" },
  { id: "driving", label: "Drive" },
  { id: "transit", label: "Transit" },
];

export function PlaceActions({
  place,
  origin,
  onShowOnMap,
}: {
  place: PlaceRecord;
  origin?: { lat: number; lng: number } | null;
  onShowOnMap?: () => void;
}) {
  const suggested = defaultTravelMode(place, origin ?? null);
  const [placeId, setPlaceId] = useState(place.id);
  const [mode, setMode] = useState<TravelMode>(suggested);
  const [chooser, setChooser] = useState(false);
  if (place.id !== placeId) {
    setPlaceId(place.id);
    setMode(suggested);
    setChooser(false);
  }

  function open(url: string) {
    window.open(url, "_blank", "noopener,noreferrer");
    setChooser(false);
  }

  function directions() {
    const url = googlePlaceDirectionsUrl(place, mode);
    if (offerAppleMapsChoice()) {
      setChooser(true);
      return;
    }
    open(url);
  }

  return (
    <div className="space-y-2" data-place-actions>
      <div className="grid grid-cols-2 gap-2">
        {onShowOnMap ? (
          <button
            type="button"
            data-show-on-map
            className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-card px-3 text-sm font-semibold text-ink shadow-sm"
            onClick={onShowOnMap}
          >
            Show on map
          </button>
        ) : null}
        <button
          type="button"
          data-directions
          data-travel-mode={mode}
          className={`inline-flex h-11 items-center justify-center rounded-full bg-accent px-3 text-sm font-semibold text-accent-ink shadow-sm ${onShowOnMap ? "" : "col-span-2"}`}
          onClick={directions}
        >
          Directions
        </button>
      </div>
      <div className="flex gap-1.5" role="group" aria-label="Travel mode">
        {MODES.map((item) => (
          <button
            key={item.id}
            type="button"
            data-mode={item.id}
            aria-pressed={mode === item.id}
            className={`h-8 flex-1 rounded-full text-xs font-semibold ${mode === item.id ? "bg-accent text-accent-ink" : "bg-paper-2 text-muted"}`}
            onClick={() => setMode(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {chooser ? (
        <div className="grid grid-cols-2 gap-2" data-directions-chooser>
          <button
            type="button"
            className="h-10 rounded-full border border-line bg-card text-sm font-semibold"
            onClick={() => open(googlePlaceDirectionsUrl(place, mode))}
          >
            Google Maps
          </button>
          <button
            type="button"
            className="h-10 rounded-full border border-line bg-card text-sm font-semibold"
            onClick={() => open(applePlaceDirectionsUrl(place, mode))}
          >
            Apple Maps
          </button>
        </div>
      ) : null}
      <a className="text-sm font-medium text-sea underline-offset-2 hover:underline" href={googlePlaceUrl(place)} target="_blank" rel="noreferrer">
        Open in Google Maps
      </a>
    </div>
  );
}
