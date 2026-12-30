"use client";

import { searchSaved } from "@via-mx/shared/domain/shares";
import { useEffect, useState } from "react";

import { StoredIcon } from "@/components/icons/icon";
import { controlClass } from "@/components/ui";
import { autocompletePlacesAction } from "@/lib/actions/atlas";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

/** One box for both jobs: places already on this map first, then new ones from Google. */
export function PlaceSearchBox({
  center,
  places,
  lists,
  onSelect,
  onChoose,
}: {
  center: { lat: number; lng: number };
  places: readonly PlaceRecord[];
  lists: readonly ListRecord[];
  onSelect: (id: string) => void;
  onChoose: (placeId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<{ placeId: string; label: string; detail: string }[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return;
    let cancel = false;
    const timer = window.setTimeout(() => {
      void autocompletePlacesAction({
        input: text,
        lat: center.lat || undefined,
        lng: center.lng || undefined,
      }).then((result) => {
        if (cancel) return;
        if (!result.ok) {
          setError(result.error);
          setHits([]);
          return;
        }
        setError(null);
        setHits(result.data);
      });
    }, 250);
    return () => {
      cancel = true;
      window.clearTimeout(timer);
    };
  }, [query, center.lat, center.lng]);

  const typed = query.trim().length >= 2;
  const saved = typed ? searchSaved(places, lists, query) : [];
  const savedIds = new Set(places.map((place) => place.googlePlaceId));
  const fresh = typed ? hits.filter((hit) => !savedIds.has(hit.placeId)) : [];

  function clear() {
    setHits([]);
    setQuery("");
  }

  return (
    <div className="relative px-4 pt-3">
      <input
        className={`${controlClass} h-12 text-base`}
        value={query}
        placeholder="Search or add a place"
        aria-label="Search or add a place"
        data-place-search
        onChange={(event) => {
          setQuery(event.target.value);
          if (event.target.value.trim().length < 2) {
            setHits([]);
            setError(null);
          }
        }}
      />
      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
      {saved.length > 0 || fresh.length > 0 ? (
        <ul className="absolute inset-x-4 top-16 z-30 overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow)]">
          {saved.length > 0 ? <li className="px-3 pt-2 text-xs text-muted">On this map</li> : null}
          {saved.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                data-saved-hit
                className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium"
                onClick={() => {
                  clear();
                  onSelect(place.id);
                }}
              >
                <StoredIcon value={lists.find((list) => list.id === place.listId)?.emoji ?? "map"} size={18} /> {place.name}
              </button>
            </li>
          ))}
          {fresh.length > 0 ? <li className="px-3 pt-2 text-xs text-muted">Add a new place</li> : null}
          {fresh.map((hit) => (
            <li key={hit.placeId}>
              <button
                type="button"
                className="min-h-12 w-full px-3 py-2 text-left"
                onClick={() => {
                  clear();
                  onChoose(hit.placeId);
                }}
              >
                <span className="block text-sm font-medium">{hit.label}</span>
                {hit.detail ? <span className="block text-xs text-muted">{hit.detail}</span> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
