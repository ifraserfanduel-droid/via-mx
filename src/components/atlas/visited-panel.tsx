"use client";

import type { AtlasSnapshot, OwnerStats, PlaceRecord } from "@/lib/domain/types";

export function VisitedPanel({
  snapshot,
  stats,
  onSelect,
}: {
  snapshot: AtlasSnapshot;
  stats: OwnerStats;
  onSelect: (id: string) => void;
}) {
  const visited = snapshot.places.filter((place) => place.visited);
  const progress = snapshot.places.length === 0 ? 0 : Math.round((visited.length / snapshot.places.length) * 100);
  return (
    <div className="space-y-4 p-4">
      <h3 className="font-serif text-xl">Where you have been</h3>
      <dl className="grid grid-cols-2 gap-2">
        <Stat label="Visited" value={String(stats.visited)} />
        <Stat label="Favorites" value={String(stats.favorites)} />
        <Stat label="Maps" value={String(stats.maps)} />
        <Stat label="Cities" value={String(stats.cities)} />
      </dl>
      <div>
        <div className="mb-1 flex justify-between text-sm">
          <span>This map</span>
          <span>{visited.length} of {snapshot.places.length}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-paper-2">
          <div className="h-full bg-sea" style={{ width: `${progress}%` }} />
        </div>
      </div>
      <ul className="space-y-2">
        {visited.map((place) => (
          <li key={place.id}>
            <PlaceRow place={place} onSelect={onSelect} />
          </li>
        ))}
      </ul>
      {visited.length === 0 ? <p className="text-sm text-muted">Nothing marked visited on this map yet.</p> : null}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-paper px-3 py-3">
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="font-serif text-2xl">{value}</dd>
    </div>
  );
}

function PlaceRow({ place, onSelect }: { place: PlaceRecord; onSelect: (id: string) => void }) {
  return (
    <button type="button" className="w-full rounded-2xl border border-line px-3 py-3 text-left" onClick={() => onSelect(place.id)}>
      <span className="block font-medium">{place.name}</span>
      <span className="text-xs text-muted">
        {place.visitedOn ?? "Date not set"}
        {place.isFavorite ? " · Favorite" : ""}
      </span>
    </button>
  );
}
