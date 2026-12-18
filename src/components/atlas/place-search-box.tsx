"use client";

import { useEffect, useState } from "react";

import { controlClass } from "@/components/ui";
import { autocompletePlacesAction } from "@/lib/actions/atlas";

export function PlaceSearchBox({
  center,
  onChoose,
}: {
  center: { lat: number; lng: number };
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

  return (
    <div className="relative px-4 pt-3">
      <input
        className={`${controlClass} h-12 text-base`}
        value={query}
        placeholder="Search places"
        aria-label="Search places"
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
      {hits.length > 0 ? (
        <ul className="absolute inset-x-4 top-16 z-30 overflow-hidden rounded-2xl border border-line bg-card shadow-[var(--shadow)]">
          {hits.map((hit) => (
            <li key={hit.placeId}>
              <button
                type="button"
                className="min-h-12 w-full px-3 py-2 text-left"
                onClick={() => {
                  setHits([]);
                  setQuery(hit.label);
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
