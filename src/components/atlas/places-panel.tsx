"use client";

import { useState } from "react";

import { Button, controlClass } from "@/components/ui";
import {
  addPlaceAction,
  createListAction,
  searchPlacesAction,
  type ActionResult,
} from "@/lib/actions/atlas";
import { LIST_COLORS, LIST_EMOJIS } from "@/lib/demo/constants";
import type { AtlasBundle, AtlasSnapshot, PlaceSearchResult } from "@/lib/domain/types";
import type { MapFilters } from "@/lib/domain/filters";

export function PlacesPanel({
  snapshot,
  filters,
  pending,
  onSelect,
  onFilterList,
  onCommit,
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  pending: boolean;
  onSelect: (id: string) => void;
  onFilterList: (listId: string | null) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [listId, setListId] = useState(filters.listId ?? snapshot.lists[0]?.id ?? "");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("🌮");
  const [color, setColor] = useState<string>(LIST_COLORS[0].value);
  const [searchError, setSearchError] = useState<string | null>(null);

  async function search() {
    setSearching(true);
    setSearchError(null);
    const result = await searchPlacesAction({
      query,
      lat: snapshot.map.centerLat || undefined,
      lng: snapshot.map.centerLng || undefined,
      maxResults: 6,
    });
    setSearching(false);
    if (!result.ok) {
      setSearchError(result.error);
      return;
    }
    setResults(result.data.results);
    setNotice(result.data.notice ?? null);
  }

  return (
    <div className="space-y-4 p-4">
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <input
          className={controlClass}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search places to add"
          aria-label="Search places"
        />
        <Button type="submit" disabled={pending || searching || query.trim().length === 0}>
          {searching ? "..." : "Search"}
        </Button>
      </form>
      {searchError ? <p className="text-sm text-danger">{searchError}</p> : null}
      {notice ? <p className="text-xs text-muted">{notice}</p> : null}
      {results.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-line p-3">
          <label className="block text-xs font-medium uppercase tracking-wide text-muted">
            Add to
            <select className={`${controlClass} mt-1`} value={listId} onChange={(event) => setListId(event.target.value)}>
              {snapshot.lists.map((list) => (
                <option key={list.id} value={list.id}>
                  {list.emoji} {list.name}
                </option>
              ))}
            </select>
          </label>
          <ul className="space-y-2">
            {results.map((place) => (
              <li key={place.googlePlaceId} className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{place.name}</p>
                  <p className="text-xs text-muted">
                    {place.rating != null ? place.rating.toFixed(1) : "No rating"}
                    {place.address ? ` · ${place.address}` : ""}
                  </p>
                </div>
                <Button
                  variant="line"
                  className="h-9 px-3"
                  disabled={pending || !listId}
                  onClick={() =>
                    onCommit(
                      addPlaceAction(snapshot.map.id, {
                        listId,
                        googlePlaceId: place.googlePlaceId,
                        name: place.name,
                        address: place.address,
                        lat: place.lat,
                        lng: place.lng,
                        rating: place.rating,
                        userRatingsTotal: place.userRatingsTotal,
                        priceLevel: place.priceLevel,
                        weekdayHours: place.weekdayHours,
                        openNow: place.openNow,
                        website: place.website,
                        phone: place.phone,
                        googleMapsUrl: place.googleMapsUrl,
                        tags: place.types,
                      }),
                    )
                  }
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex items-center justify-between">
        <h3 className="font-serif text-xl">Lists</h3>
        <Button variant="ghost" className="h-9" onClick={() => setCreating((value) => !value)}>
          {creating ? "Close" : "New list"}
        </Button>
      </div>
      {creating ? (
        <form
          className="space-y-3 rounded-2xl bg-paper p-3"
          onSubmit={(event) => {
            event.preventDefault();
            onCommit(
              createListAction({ mapId: snapshot.map.id, name, emoji, color }).then((result) => {
                if (result.ok) {
                  setCreating(false);
                  setName("");
                }
                return result;
              }),
            );
          }}
        >
          <input className={controlClass} value={name} onChange={(event) => setName(event.target.value)} placeholder="List name" aria-label="List name" required />
          <div className="flex flex-wrap gap-1">
            {LIST_EMOJIS.map((item) => (
              <button key={item} type="button" className={`grid h-9 w-9 place-items-center rounded-full ${emoji === item ? "bg-white ring-2 ring-sea" : "bg-card"}`} onClick={() => setEmoji(item)} aria-label={`Use ${item}`}>
                {item}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {LIST_COLORS.map((swatch) => (
              <button key={swatch.value} type="button" className={`h-8 w-8 rounded-full ${color === swatch.value ? "ring-2 ring-ink ring-offset-2" : ""}`} style={{ background: swatch.value }} onClick={() => setColor(swatch.value)} aria-label={swatch.name} />
            ))}
          </div>
          <Button type="submit" disabled={pending || name.trim().length === 0}>
            Create list
          </Button>
        </form>
      ) : null}

      {snapshot.lists.map((list) => {
        const places = snapshot.places.filter((place) => place.listId === list.id);
        const active = filters.listId === list.id;
        return (
          <section key={list.id}>
            <button type="button" className="flex w-full items-center gap-2 text-left" onClick={() => onFilterList(active ? null : list.id)}>
              <span className="h-8 w-1.5 rounded-full" style={{ background: list.color }} />
              <span className="text-lg">{list.emoji}</span>
              <span className="font-medium">{list.name}</span>
              <span className="text-sm text-muted">{places.length}</span>
            </button>
            <ul className="mt-1">
              {places.map((place) => (
                <li key={place.id}>
                  <button type="button" className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-paper" onClick={() => onSelect(place.id)}>
                    <span>
                      <span className="block text-sm font-medium">{place.name}</span>
                      <span className="block text-xs text-muted">{place.visited ? "Visited" : "Not yet"}</span>
                    </span>
                    {place.rating != null ? <span className="text-sm">{place.rating.toFixed(1)}</span> : null}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
