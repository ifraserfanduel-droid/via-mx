"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { EmptyFilterAsk } from "@/components/atlas/empty-filter-ask";
import { HeardFrom, emptyHeard, heardSource, type HeardFromValue } from "@/components/atlas/heard-from";
import { ListEmojiPicker, PinIconPicker, PricePicker, TagPicker } from "@/components/atlas/place-attributes";
import { Button, controlClass } from "@/components/ui";
import {
  addPlaceAction,
  createListAction,
  searchPlacesAction,
  updateListAction,
  type ActionResult,
} from "@/lib/actions/atlas";
import { StoredIcon } from "@/components/icons/icon";
import { SliceIcons } from "@/components/icons/slice-icons";
import { LIST_COLORS } from "@/lib/demo/constants";
import { activeFilterCount, visiblePlaces, type MapFilters } from "@/lib/domain/filters";
import type { AtlasBundle, AtlasSnapshot, ListRecord, PlaceRecord, PlaceSearchResult } from "@/lib/domain/types";
import type { PreferredAi } from "@/lib/ai/launch";
import { mapEmojiContext } from "@/lib/places/locale";
import { placePinView } from "@/lib/places/pin-view";
import { toPriceLevel } from "@/lib/places/taxonomy";

export function PlacesPanel({
  snapshot,
  filters,
  preferredAi,
  pending,
  onSelect,
  onCommit,
  authors = {},
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  preferredAi: PreferredAi | null;
  pending: boolean;
  onSelect: (id: string) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  authors?: Record<string, string>;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceSearchResult[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [listId, setListId] = useState(filters.listId ?? snapshot.lists[0]?.id ?? "");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("tacos");
  const [color, setColor] = useState<string>(LIST_COLORS[0].value);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [draftIcon, setDraftIcon] = useState<string | null>(null);
  const [heard, setHeard] = useState<HeardFromValue>(emptyHeard);
  const [nudge, setNudge] = useState(false);
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [draftPrice, setDraftPrice] = useState<number | null>(null);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const shown = visiblePlaces(snapshot, filters);
  const needle = query.trim().toLowerCase();
  const listed = needle ? shown.filter((place) => place.name.toLowerCase().includes(needle)) : shown;
  const filtering = activeFilterCount(filters) > 0 || needle.length > 0;
  const filterSig = filtering
    ? `${filters.listId ?? ""}|${filters.visit}|${filters.dayId ?? ""}|${filters.price ?? ""}|${filters.query}|${filters.tags.join(",")}|${needle}`
    : "";
  const [overrideSig, setOverrideSig] = useState(filterSig);
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  if (overrideSig !== filterSig) {
    setOverrideSig(filterSig);
    setOverrides({});
  }
  const storedOpen = useSyncExternalStore(
    subscribeListOpen,
    () => listOpenSnapshot(snapshot.map.id, snapshot.lists),
    () => null,
  );
  useEffect(() => {
    markListOpenReady();
  }, []);
  const preference = storedOpen ?? defaultListOpen(snapshot.lists);

  function matchesFor(listId: string) {
    return listed.filter((place) => place.listId === listId).length;
  }

  function isOpen(listId: string, matches: number) {
    if (Object.prototype.hasOwnProperty.call(overrides, listId)) return overrides[listId];
    if (filtering) return matches > 0;
    return Boolean(preference[listId]);
  }

  function remember(next: Record<string, boolean>) {
    writeListOpen(snapshot.map.id, next);
  }

  function toggleList(listId: string, matches: number) {
    const nextOpen = !isOpen(listId, matches);
    setOverrides((current) => ({ ...current, [listId]: nextOpen }));
    remember({ ...preference, [listId]: nextOpen });
  }

  function setEvery(open: boolean) {
    const next: Record<string, boolean> = {};
    for (const list of snapshot.lists) next[list.id] = open;
    setOverrides(next);
    remember(next);
  }

  const allOpen = snapshot.lists.length > 0 && snapshot.lists.every((list) => isOpen(list.id, matchesFor(list.id)));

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

  const reviewedSourceIds = new Set(
    (snapshot.verdicts ?? [])
      .slice()
      .sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))
      .reduce((ids, verdict) => {
        if (!ids.has(verdict.sourceId)) ids.add(verdict.sourceId);
        return ids;
      }, new Set<string>()),
  );
  const unreviewed = snapshot.sources.filter((source) => !reviewedSourceIds.has(source.id)).length;

  return (
    <div className="space-y-4 p-4">
      {unreviewed > 0 ? (
        <p className="rounded-2xl bg-paper px-3 py-2 text-sm text-muted">
          {unreviewed} source{unreviewed === 1 ? "" : "s"} not reviewed yet. Ask AI to work through list_sources_needing_review and add_source_verdict.
        </p>
      ) : null}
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
                  <StoredIcon value={list.emoji} size={16} /> {list.name}
                </option>
              ))}
            </select>
          </label>
          <details className="rounded-2xl bg-paper px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">Pin, tags, and price</summary>
            <div className="mt-3 space-y-3">
              <PinIconPicker selectedId={draftIcon} onSelect={setDraftIcon} />
              <TagPicker tags={draftTags} onChange={setDraftTags} />
              <PricePicker value={draftPrice} onChange={setDraftPrice} />
            </div>
          </details>
          <HeardFrom value={heard} onChange={setHeard} nudge={nudge} />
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
                  onClick={() => {
                    const source = heardSource(heard);
                    if (!source && !nudge) {
                      setNudge(true);
                      return;
                    }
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
                        priceLevel: draftPrice ?? toPriceLevel(place.priceLevel),
                        icon: draftIcon,
                        tags: draftTags.length > 0 ? draftTags : place.types,
                        weekdayHours: place.weekdayHours,
                        openNow: place.openNow,
                        website: place.website,
                        phone: place.phone,
                        googleMapsUrl: place.googleMapsUrl,
                        sources: source ? [source] : undefined,
                      }),
                    );
                  }}
                >
                  Add
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {shown.length === 0 && activeFilterCount(filters) > 0 ? (
        <EmptyFilterAsk mapId={snapshot.map.id} mapName={snapshot.map.title} filters={filters} preferredAi={preferredAi} />
      ) : null}
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-serif text-xl">Lists</h3>
        <div className="flex items-center gap-3">
          {snapshot.lists.length > 0 ? (
            <button type="button" data-lists-toggle-all className="text-xs font-semibold text-sea" onClick={() => setEvery(!allOpen)}>
              {allOpen ? "Collapse all" : "Expand all"}
            </button>
          ) : null}
          <Button variant="ghost" className="h-9" onClick={() => setCreating((value) => !value)}>
            {creating ? "Close" : "New list"}
          </Button>
        </div>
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
          <ListEmojiPicker selected={emoji} onSelect={setEmoji} />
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
        const places = listed.filter((place) => place.listId === list.id);
        const total = snapshot.places.filter((place) => place.listId === list.id).length;
        const open = isOpen(list.id, places.length);
        const dimmed = filtering && places.length === 0;
        const panelId = `list-places-${list.id}`;
        return (
          <section key={list.id} data-list={list.id} data-list-open={open ? "true" : "false"} data-list-dimmed={dimmed ? "true" : undefined} className={dimmed ? "opacity-40" : undefined}>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-list-toggle={list.id}
                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                aria-expanded={open}
                aria-controls={panelId}
                onClick={() => toggleList(list.id, places.length)}
              >
                <span className="h-8 w-1.5 rounded-full" style={{ background: list.color }} />
                <StoredIcon value={list.emoji} size={22} />
                <span className="truncate font-medium">{list.name}</span>
                <span className="text-sm text-muted" data-list-count>
                  {filtering ? `${places.length}/${total}` : total}
                </span>
                <Chevron open={open} />
              </button>
              <button
                type="button"
                data-list-icon={list.id}
                className="link-btn shrink-0 text-xs text-rose"
                onClick={(event) => {
                  event.stopPropagation();
                  setEditingListId(editingListId === list.id ? null : list.id);
                }}
              >
                Icon
              </button>
            </div>
            {editingListId === list.id ? (
              <div className="mt-2 rounded-2xl bg-paper p-2">
                <ListEmojiPicker
                  selected={list.emoji}
                  onSelect={(next) => onCommit(updateListAction(snapshot.map.id, list.id, { emoji: next }))}
                />
              </div>
            ) : null}
            <div
              id={panelId}
              className="grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none"
              style={{ gridTemplateRows: open ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden" inert={open ? undefined : true}>
                <ul className="mt-1">
                  {places.map((place) => (
                    <li key={place.id}>
                      <button type="button" data-place-row={place.name} className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-paper" onClick={() => onSelect(place.id)}>
                        <span>
                          <span className="block text-sm font-medium">
                            {rowMark(place, list, snapshot.map)} {place.name}
                          </span>
                          <span className="block text-xs text-muted">
                            {place.visited ? "Visited" : "Not yet"}
                            {place.addedBy && authors[place.addedBy] ? ` · Added by ${authors[place.addedBy]}` : ""}
                          </span>
                        </span>
                        {place.rating != null ? <span className="text-sm">{place.rating.toFixed(1)}</span> : null}
                      </button>
                    </li>
                  ))}
                  {places.length === 0 ? <li className="px-2 py-1 text-xs text-muted">{filtering ? "No matches" : "No places yet"}</li> : null}
                </ul>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden
      className={`ml-auto shrink-0 text-muted transition-transform duration-200 ease-out motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
    >
      <path d="M3.2 6.1 8 10.6l4.8-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const listOpenListeners = new Set<() => void>();
const listOpenMemory = new Map<string, Record<string, boolean>>();
let listOpenReady = false;

function subscribeListOpen(listener: () => void) {
  listOpenListeners.add(listener);
  return () => listOpenListeners.delete(listener);
}

function emitListOpen() {
  for (const listener of listOpenListeners) listener();
}

function markListOpenReady() {
  if (listOpenReady) return;
  listOpenReady = true;
  emitListOpen();
}

function listOpenKey(mapId: string) {
  return `via-mx:list-open:${mapId}`;
}

function defaultListOpen(lists: { id: string }[]): Record<string, boolean> {
  if (lists.length === 1) return { [lists[0].id]: true };
  return {};
}

function isBoolRecord(value: unknown): value is Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every((item) => typeof item === "boolean");
}

function listOpenSnapshot(mapId: string, lists: { id: string }[]) {
  if (!listOpenReady) return null;
  const cached = listOpenMemory.get(mapId);
  if (cached) return cached;
  let value = defaultListOpen(lists);
  try {
    const raw = localStorage.getItem(listOpenKey(mapId));
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isBoolRecord(parsed)) value = parsed;
    }
  } catch {
    value = defaultListOpen(lists);
  }
  listOpenMemory.set(mapId, value);
  return value;
}

function rowMark(place: PlaceRecord, list: ListRecord, map: AtlasSnapshot["map"]) {
  const view = placePinView(place, list, mapEmojiContext(map));
  return <SliceIcons slices={view.slices} size={16} />;
}

function writeListOpen(mapId: string, value: Record<string, boolean>) {
  listOpenMemory.set(mapId, value);
  try {
    localStorage.setItem(listOpenKey(mapId), JSON.stringify(value));
  } catch {
    // Private mode can reject storage; the in-memory map still tracks this session.
  }
  emitListOpen();
}
