"use client";

import { listLabel } from "@via-mx/shared/domain/filing";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import { EmptyFilterAsk } from "@/components/atlas/empty-filter-ask";
import { ListEmojiPicker } from "@/components/atlas/place-attributes";
import { Button, controlClass } from "@/components/ui";
import {
  createListAction,
  updateListAction,
  type ActionResult,
} from "@/lib/actions/atlas";
import { StoredIcon } from "@/components/icons/icon";
import { SliceIcons } from "@/components/icons/slice-icons";
import { LIST_COLORS } from "@/lib/demo/constants";
import { activeFilterCount, visiblePlaces, type FilterContext, type MapFilters } from "@/lib/domain/filters";
import type { AtlasBundle, AtlasSnapshot, ListRecord, PlaceRecord } from "@/lib/domain/types";
import type { PreferredAi } from "@/lib/ai/launch";
import { mapEmojiContext } from "@/lib/places/locale";
import { placePinView } from "@/lib/places/pin-view";

export function PlacesPanel({
  snapshot,
  filters,
  preferredAi,
  pending,
  onSelect,
  onCommit,
  onShare,
  onAddPost,
  onImport,
  onDeleted,
  shared,
  authors = {},
}: {
  snapshot: AtlasSnapshot & FilterContext;
  filters: MapFilters;
  preferredAi: PreferredAi | null;
  pending: boolean;
  onSelect: (id: string) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  /** Set for the map's owner: starts a shared version from the places on show. */
  onShare?: (placeIds: string[], listId?: string) => void;
  /** Set for people who can add places: brings in lists saved in Google Maps. */
  onAddPost?: () => void;
  onImport?: () => void;
  /** Set for people who can edit: opens the places removed lately. */
  onDeleted?: () => void;
  /** The versions already shared from this map. */
  shared?: ReactNode;
  authors?: Record<string, string>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("tacos");
  const [color, setColor] = useState<string>(LIST_COLORS[0].value);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const shown = visiblePlaces(snapshot, filters);
  const shareable = shown.filter((place) => !place.linked);
  const filtering = activeFilterCount(filters) > 0;
  const filterSig = filtering
    ? `${filters.listId ?? ""}|${filters.visit}|${filters.dayId ?? ""}|${filters.price ?? ""}|${filters.query}|${filters.onlyNew}|${filters.searches.join(",")}|${filters.tags.join(",")}`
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
    return shown.filter((place) => place.listId === listId).length;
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

  return (
    <div className="space-y-4 p-4">
      {shown.length === 0 && activeFilterCount(filters) > 0 ? (
        <EmptyFilterAsk mapId={snapshot.map.id} mapName={snapshot.map.title} filters={filters} preferredAi={preferredAi} />
      ) : null}
      <div className="flex items-center justify-between gap-3">
        {onShare && shareable.length > 0 ? (
          <Button variant="solid" data-share-places onClick={() => onShare(shareable.map((place) => place.id))}>
            {!filtering ? "Share full map" : shareable.length === 1 ? "Share this place" : `Share these ${shareable.length} places`}
          </Button>
        ) : (
            <span />
        )}
        <button
          type="button"
          data-list-options
          className="min-h-11 min-w-11 border border-line font-semibold"
          aria-label="List options"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((value) => !value)}
        >
          ···
        </button>
      </div>
      {menuOpen ? (
        <div className="flex flex-wrap gap-2">
          {snapshot.lists.length > 0 ? (
            <Button
              variant="solid"
              data-lists-toggle-all
              onClick={() => {
                setEvery(!allOpen);
                setMenuOpen(false);
              }}
            >
              {allOpen ? "Collapse all" : "Expand all"}
            </Button>
          ) : null}
          <Button
            variant="solid"
            onClick={() => {
              setCreating((value) => !value);
              setMenuOpen(false);
            }}
          >
            {creating ? "Cancel new list" : "New list"}
          </Button>
          {onAddPost ? (
            <Button
              variant="solid"
              data-add-post
              onClick={() => {
                setMenuOpen(false);
                onAddPost();
              }}
            >
              Add from a post
            </Button>
          ) : null}
          {onImport ? (
            <Button
              variant="solid"
              data-import
              onClick={() => {
                setMenuOpen(false);
                onImport();
              }}
            >
              Import from Google Maps
            </Button>
          ) : null}
          {onDeleted ? (
            <Button
              variant="solid"
              data-open-deleted
              onClick={() => {
                setMenuOpen(false);
                onDeleted();
              }}
            >
              Recently deleted
            </Button>
          ) : null}
        </div>
      ) : null}
      {shared}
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
        const places = shown.filter((place) => place.listId === list.id);
        const total = snapshot.places.filter((place) => place.listId === list.id).length;
        const ownPlaces = places.filter((place) => !place.linked);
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
                <span className="truncate font-medium">{listLabel(list)}</span>
                <span className="text-sm text-muted" data-list-count>
                  {filtering ? `${places.length}/${total}` : total}
                </span>
                <Chevron open={open} />
              </button>
              {list.linked ? null : <button
                type="button"
                data-list-icon={list.id}
                className="link-btn shrink-0 text-xs text-rose"
                onClick={(event) => {
                  event.stopPropagation();
                  setEditingListId(editingListId === list.id ? null : list.id);
                }}
              >
                Icon
              </button>}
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
                {onShare && ownPlaces.length > 0 ? (
                  <Button data-share-list={list.name} aria-label={`Share ${list.name}`} className="text-sm" onClick={() => onShare(ownPlaces.map((place) => place.id), list.id)}>
                    Share this list
                  </Button>
                ) : null}
                <ul className="mt-1">
                  {places.map((place) => (
                    <li key={place.id}>
                      <button type="button" data-place-row={place.name} className="flex w-full items-center justify-between gap-3 rounded-xl px-2 py-2 text-left hover:bg-paper" onClick={() => onSelect(place.id)}>
                        <span>
                          <span className="block text-sm font-medium">
                            {rowMark(place, list, snapshot.map)} {place.name}
                            {snapshot.newIds.has(place.id) ? <span className="ml-1.5 text-xs font-semibold text-rose">New</span> : null}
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
