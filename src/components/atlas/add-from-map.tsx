"use client";

import { useState } from "react";

import { HeardFrom, emptyHeard, heardSource, type HeardFromValue } from "@/components/atlas/heard-from";
import { StoredIcon } from "@/components/icons/icon";
import { controlClass } from "@/components/ui";
import type { ListRecord, PlacePhotoRef, PlaceRecord, PlaceSearchResult, SourceDraft } from "@/lib/domain/types";
import { placePhotoMediaPath } from "@/lib/google/photo-refs";
import { suggestedIcon } from "@/lib/places/composition";
import { resolveIconKey } from "@/lib/icons/catalog";

export type MapPick =
  | { status: "loading"; label: string; point: { lat: number; lng: number } | null }
  | { status: "ready"; place: PlaceSearchResult; photos: PlacePhotoRef[]; point: { lat: number; lng: number } | null }
  | { status: "error"; message: string; point: { lat: number; lng: number } | null };

export function AddFromMap({
  pick,
  lists,
  saved,
  canAdd,
  pending,
  onClose,
  onSave,
}: {
  pick: MapPick;
  lists: ListRecord[];
  saved: PlaceRecord | null;
  canAdd: boolean;
  pending: boolean;
  onClose: () => void;
  onSave: (input: { listId: string; notes: string; newListName: string; sources?: SourceDraft[] }) => void;
}) {
  const [listId, setListId] = useState(saved?.listId || lists[0]?.id || "new");
  const [notes, setNotes] = useState("");
  const [newListName, setNewListName] = useState("");
  const [heard, setHeard] = useState<HeardFromValue>(emptyHeard);
  const [nudge, setNudge] = useState(false);
  const savedList = saved ? lists.find((list) => list.id === saved.listId) : null;

  return (
    <div className="space-y-4 p-4" data-add-sheet>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-serif text-2xl tracking-tight">{pick.status === "loading" ? pick.label : "Add this spot"}</h2>
        <button type="button" className="min-h-11 px-2 text-sm font-semibold text-muted" onClick={onClose}>
          Cancel
        </button>
      </div>
      {pick.status === "loading" ? <p className="text-sm text-muted">Fetching the place…</p> : null}
      {pick.status === "error" ? <p className="text-sm text-danger">{pick.message}</p> : null}
      {pick.status === "ready" ? (
        <PlaceSummary place={pick.place} photos={pick.photos} savedList={savedList?.name ?? null} />
      ) : null}
      {pick.status === "ready" && canAdd ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const source = heardSource(heard);
            if (!source && !nudge) {
              setNudge(true);
              return;
            }
            onSave({ listId, notes, newListName, sources: source ? [source] : undefined });
          }}
        >
          <label className="block text-sm font-medium">
            {saved ? "List" : "Add to list"}
            <select
              className={`${controlClass} mt-1 h-12 text-base`}
              value={listId}
              data-list-picker
              onChange={(event) => setListId(event.target.value)}
            >
              {lists.map((list) => (
                <option key={list.id} value={list.id}>
                  <StoredIcon value={list.emoji} size={16} /> {list.name}
                </option>
              ))}
              <option value="new">+ New list</option>
            </select>
          </label>
          {listId === "new" ? (
            <input
              className={`${controlClass} h-12 text-base`}
              value={newListName}
              placeholder="List name"
              aria-label="New list name"
              onChange={(event) => setNewListName(event.target.value)}
            />
          ) : null}
          <label className="block text-sm font-medium">
            Notes
            <textarea
              className={`${controlClass} mt-1 h-20 py-2 text-base`}
              value={notes}
              placeholder="Optional note"
              aria-label="Notes"
              onChange={(event) => setNotes(event.target.value)}
            />
          </label>
          <HeardFrom value={heard} onChange={setHeard} nudge={nudge} />
          <button
            type="submit"
            data-add-to-list
            className="h-12 w-full rounded-full bg-accent text-base font-semibold text-accent-ink disabled:opacity-50"
            disabled={pending || (listId === "new" ? newListName.trim().length === 0 : !listId) || (saved != null && saved.listId === listId)}
          >
            {pending ? "Saving" : saved ? (saved.listId === listId ? `Already on ${savedList?.name ?? "this list"}` : "Move to this list") : "Add to list"}
          </button>
        </form>
      ) : null}
      {pick.status === "ready" && pick.place.weekdayHours.length > 0 ? (
        <ul className="space-y-1 text-sm text-muted">
          {pick.place.weekdayHours.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {pick.status === "ready" && !canAdd ? (
        <p className="text-sm text-muted">You can look at this place. Only editors can add it to a list.</p>
      ) : null}
    </div>
  );
}

function PlaceSummary({
  place,
  photos,
  savedList,
}: {
  place: PlaceSearchResult;
  photos: PlacePhotoRef[];
  savedList: string | null;
}) {
  const icon = suggestedIcon({
    name: place.name,
    tags: place.types,
    signals: {
      primaryType: place.primaryType,
      types: place.source === "google" ? place.types : [],
      servesVegetarianFood: place.servesVegetarianFood,
    },
  });
  const emoji = resolveIconKey(icon, "pin");
  const kind = (place.primaryType || place.types[0] || "place").replaceAll("_", " ");
  const photo = photos[0];
  return (
    <div className="space-y-3">
      {photo ? (
        <img
          src={placePhotoMediaPath(photo.name)}
          alt=""
          className="h-40 w-full rounded-2xl object-cover"
        />
      ) : (
        <div className="grid h-24 place-items-center rounded-2xl bg-paper text-4xl" aria-hidden>
          <StoredIcon value={emoji} size={40} />
        </div>
      )}
      <div>
        <p className="font-serif text-2xl leading-tight" data-picked-place>
          {place.name}
        </p>
        <p className="mt-1 text-sm capitalize text-muted">{kind}</p>
        <p className="mt-1 text-sm">
          {place.rating != null ? `${place.rating.toFixed(1)}` : "No rating"}
          {place.userRatingsTotal ? ` · ${place.userRatingsTotal.toLocaleString()} reviews` : ""}
        </p>
        {place.address ? <p className="mt-1 text-sm text-muted">{place.address}</p> : null}
        {savedList ? <p className="mt-2 text-sm font-medium">Already saved on {savedList}.</p> : null}
      </div>
    </div>
  );
}
