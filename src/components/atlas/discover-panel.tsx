"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { StoredIcon } from "@/components/icons/icon";
import { Button, controlClass } from "@/components/ui";
import { discoverMapsAction } from "@/lib/actions/profile";
import type { DiscoverMap } from "@/lib/domain/types";

export function DiscoverPanel({ homeCity }: { homeCity: string | null }) {
  const [allCities, setAllCities] = useState(!homeCity);
  const [city, setCity] = useState(homeCity ?? "");
  const [maps, setMaps] = useState<DiscoverMap[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);

  useEffect(() => {
    let cancel = false;
    void discoverMapsAction(allCities ? null : city).then((result) => {
      if (cancel) return;
      setPending(false);
      if (!result.ok) {
        setError(result.error);
        setMaps([]);
        return;
      }
      setError(null);
      // Your own are managed on the city or trip they came from.
      setMaps(result.data.filter((map) => !map.isMine));
    });
    return () => {
      cancel = true;
    };
  }, [allCities, city]);

  return (
    <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
      <div className="flex gap-2">
        <input
          className={controlClass}
          value={city}
          aria-label="City"
          placeholder="City"
          disabled={allCities}
          onChange={(event) => {
            setPending(true);
            setCity(event.target.value);
          }}
        />
        <Button
          variant={allCities ? "primary" : "line"}
          className="shrink-0"
          onClick={() => {
            setPending(true);
            setAllCities((value) => !value);
          }}
        >
          {allCities ? "All cities" : "This city"}
        </Button>
      </div>
      <p className="text-sm text-muted">Public maps from travelers.</p>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {pending ? <p className="text-sm text-muted">Looking for shared maps…</p> : null}
      {!pending && maps.length === 0 && !error ? <p className="text-sm text-muted">No public maps for this city yet.</p> : null}
      <ul className="space-y-2">
        {maps.map((map) => (
          <li key={map.id} className="rounded-2xl bg-paper px-3 py-3">
            <p className="font-medium">
              <StoredIcon value={map.coverEmoji} size={18} /> {map.title}
            </p>
            <p className="text-sm text-muted">
              {map.destination || "Anywhere"} · {map.creatorName} · {map.placeCount} places
            </p>
            <Link href={`/m/${map.slug}`} className="mt-2 inline-flex h-10 items-center text-sm font-medium text-sea">
              Open map
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
