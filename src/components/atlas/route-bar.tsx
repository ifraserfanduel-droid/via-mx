"use client";

import { useEffect, useState } from "react";

import { addSuggestedPlacesAction } from "@/lib/actions/atlas";
import type { AtlasBundle, ClientMap } from "@/lib/domain/types";
import { StoredIcon } from "@/components/icons/icon";
import { mapEmojiContext, resolveEmoji } from "@/lib/places/locale";
import { pillLabel, routePoints, shortTripDate } from "@/lib/trips/route";

interface Suggestion {
  name: string;
  google_place_id: string | null;
  address: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  user_rating_count: number | null;
  summary: string;
  icon: string;
  tags: string[];
}

interface IdeaGroup {
  id: string;
  name: string;
  dates: string;
  suggestions: Suggestion[];
}

export function RouteBar({
  map,
  focus,
  ideasOpen,
  onFocus,
  onToggleIdeas,
  onAdded,
}: {
  map: ClientMap;
  focus: string;
  ideasOpen: boolean;
  onFocus: (key: string) => void;
  onToggleIdeas: () => void;
  onAdded: (bundle: AtlasBundle) => void;
}) {
  const points = routePoints(map.tripBrief);
  const [groups, setGroups] = useState<IdeaGroup[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stopKey = (map.tripBrief.stops ?? []).map((stop) => `${stop.id}:${stop.name}:${stop.lat ?? ""}`).join("|");

  useEffect(() => {
    const stops = map.tripBrief.stops ?? [];
    if (stops.length === 0) return;
    let cancel = false;
    void (async () => {
      const loaded = await Promise.all(
        stops.map(async (stop) => {
          const params = new URLSearchParams({ destination: stop.name, tripType: map.tripBrief.tripType ?? "" });
          if (stop.lat != null) params.set("lat", String(stop.lat));
          if (stop.lng != null) params.set("lng", String(stop.lng));
          const response = await fetch(`/api/places/suggestions?${params.toString()}`);
          const json = (await response.json()) as { suggestions?: Suggestion[] };
          const start = shortTripDate(stop.startDate);
          const end = shortTripDate(stop.endDate);
          return {
            id: stop.id,
            name: stop.name,
            dates: start && end && start !== end ? `${start} → ${end}` : start || end,
            suggestions: json.suggestions ?? [],
          };
        }),
      );
      if (!cancel) setGroups(loaded);
    })();
    return () => {
      cancel = true;
    };
  }, [map.id, map.tripBrief.tripType, stopKey, map.tripBrief.stops]);

  const visible = focus === "all" ? groups : groups.filter((group) => group.id === focus || group.name.toLowerCase() === points.find((point) => point.key === focus)?.name.toLowerCase());
  const shown = visible.length > 0 ? visible : groups;

  async function add(items: Suggestion[]) {
    if (items.length === 0) return;
    setBusy(true);
    setError(null);
    const result = await addSuggestedPlacesAction(
      map.id,
      items.map((item) => ({
        name: item.name,
        lat: item.lat,
        lng: item.lng,
        address: item.address,
        googlePlaceId: item.google_place_id,
        rating: item.rating,
        userRatingsTotal: item.user_rating_count,
        researchNotes: item.summary,
        icon: item.icon,
        tags: item.tags,
      })),
    );
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdded(result.data);
  }

  return (
    <div className="pointer-events-none absolute left-3 right-3 top-[4.5rem] z-30 flex flex-col gap-2 lg:left-4 lg:right-4 lg:top-4">
      <div className="pointer-events-auto flex gap-2 overflow-x-auto pb-0.5" data-route-bar>
        <button
          type="button"
          data-route-pill="all"
          className={`h-10 shrink-0 rounded-full px-3 text-sm font-medium shadow-sm ${focus === "all" ? "bg-accent text-accent-ink" : "bg-card text-ink"}`}
          onClick={() => onFocus("all")}
        >
          All stops
        </button>
        {points.map((point) => (
          <button
            key={point.key}
            type="button"
            data-route-pill={point.key}
            className={`h-10 shrink-0 rounded-full px-3 text-sm font-medium shadow-sm ${focus === point.key ? "bg-accent text-accent-ink" : "bg-card text-ink"}`}
            onClick={() => {
              onFocus(point.key);
              if (!ideasOpen) onToggleIdeas();
            }}
          >
            {point.kind === "arrive" ? <StoredIcon value="plane" size={14} className="mr-1" /> : point.kind === "depart" ? <StoredIcon value="home" size={14} className="mr-1" /> : null}
            {pillLabel(point)}
          </button>
        ))}
        <button
          type="button"
          data-must-see-toggle
          className={`h-10 shrink-0 rounded-full px-3 text-sm font-medium shadow-sm ${ideasOpen ? "bg-accent text-accent-ink" : "bg-card text-sea"}`}
          onClick={onToggleIdeas}
        >
          Must-See Ideas
        </button>
      </div>
      {ideasOpen ? (
        <div className="pointer-events-auto max-h-36 space-y-2 overflow-y-auto rounded-2xl bg-card/95 p-3 shadow-md" data-must-see>
          {shown.map((group) => (
            <div key={group.id}>
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {group.name}
                  {group.dates ? <span className="font-normal text-muted"> · {group.dates}</span> : null}
                </p>
                <button type="button" className="text-xs text-sea" disabled={busy || group.suggestions.length === 0} onClick={() => void add(group.suggestions)}>
                  Add all must-sees
                </button>
              </div>
              {group.suggestions.length === 0 ? <p className="text-xs text-muted">No iconic list for this stop yet.</p> : null}
              <div className="flex gap-2 overflow-x-auto">
                {group.suggestions.map((item) => (
                  <div key={item.name} data-suggestion={item.name} className="w-44 shrink-0 rounded-xl bg-paper px-2 py-2">
                    <p className="truncate text-sm font-medium">
                      <StoredIcon value={resolveEmoji(item.icon, mapEmojiContext(map), { name: item.name, tags: item.tags }).key} size={14} /> {item.name}
                    </p>
                    <p className="line-clamp-2 text-xs text-muted">{item.summary}</p>
                    <button
                      type="button"
                      data-add-suggestion={item.name}
                      className="mt-1 text-xs font-medium text-sea"
                      disabled={busy}
                      onClick={() => void add([item])}
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {error ? <p className="text-xs text-danger">{error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
