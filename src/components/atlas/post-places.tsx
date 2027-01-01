"use client";

import { EVERYWHERE, newCity } from "@via-mx/shared/domain/filing";
import { useState } from "react";

import { Button, controlClass } from "@/components/ui";
import { findPostPlacesAction, savePostPlacesAction, type ActionResult } from "@/lib/actions/atlas";
import type { AtlasBundle, ListRecord } from "@/lib/domain/types";
import type { FiledPlace } from "@/lib/sources/post-match";

/** Fills in the places named in a link, caption or typed name, for the person to confirm. */
export function PostPlaces({
  mapId,
  lists,
  pending,
  inDialog = false,
  onCommit,
  onClose,
}: {
  mapId: string;
  lists: ListRecord[];
  pending: boolean;
  /** A dialog already has the title and Close. */
  inDialog?: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [found, setFound] = useState<FiledPlace[] | null>(null);
  const [choices, setChoices] = useState<{ id: string; title: string }[]>([]);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [listId, setListId] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function find() {
    setBusy(true);
    setMessage(null);
    const result = await findPostPlacesAction(mapId, text);
    setBusy(false);
    if (!result.ok) return setMessage(result.error);
    const keptLink = result.data.link ?? link;
    setLink(keptLink);
    setFound(result.data.places);
    setChoices(result.data.choices);
    setTicked(new Set(result.data.places.filter((item) => item.sure).map((item) => item.place.googlePlaceId)));
    setMessage(result.data.note);
    if (result.data.link && result.data.places.length === 0) setText("");
  }

  function toggle(id: string) {
    setTicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const chosen = (found ?? []).filter((item) => ticked.has(item.place.googlePlaceId)).map((item) => ({ ...item.place, saveTo: item.saveTo }));
  const allHere = chosen.every((place) => place.saveTo === mapId);

  function saveIn(id: string, saveTo: string) {
    setFound((current) => current?.map((item) => (item.place.googlePlaceId === id ? { ...item, saveTo } : item)) ?? null);
  }

  return (
    <form
      data-post-places
      className={inDialog ? "space-y-3" : "space-y-3 rounded-2xl border border-line bg-card p-3"}
      onSubmit={(event) => {
        event.preventDefault();
        void find();
      }}
    >
      {inDialog ? null : (
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-medium">Add from a post</h3>
          <Button variant="ghost" className="h-11" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
      {link ? <p className="truncate text-sm text-muted">Link kept: {link.replace(/^https?:\/\//, "")}</p> : null}
      <textarea
        className={controlClass}
        rows={3}
        value={text}
        aria-label="Link, caption or place name"
        placeholder={link ? "Paste the caption, or type the place name" : "Paste a link, a caption, or a place name"}
        onChange={(event) => setText(event.target.value)}
      />
      <Button variant={chosen.length > 0 ? "line" : "solid"} className="min-h-11" disabled={pending || busy || !text.trim()} type="submit">
        {busy ? "Finding places…" : found ? "Find again" : "Find places"}
      </Button>
      {message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}
      {found && found.length === 0 ? (
        <p className="text-sm text-muted">
          {link ? "We can't read the post itself. Paste its caption, or type the place name, and we'll fill in the rest." : "No place found. Try the name with its city."}
        </p>
      ) : null}
      {found && found.length > 0 ? (
        <>
          <p className="font-medium">{found.length === 1 ? "Is this the place?" : "Are these the places?"}</p>
          <ul className="space-y-1">
            {found.map(({ asked, place, sure, saveTo }) => (
              <li key={place.googlePlaceId}>
                <label className="flex min-h-11 items-start gap-3 py-1 text-sm">
                  <input type="checkbox" className="mt-1 size-5 accent-accent" checked={ticked.has(place.googlePlaceId)} onChange={() => toggle(place.googlePlaceId)} />
                  <span>
                    <span className="font-medium">{place.name}</span>
                    <span className="block text-xs text-muted">{place.address}</span>
                    {sure ? null : <span className="block text-xs text-danger">The post says “{asked}”. Check this one.</span>}
                  </span>
                </label>
                <label className="mb-2 ml-8 flex items-center gap-2 text-sm">
                  <span className="shrink-0 text-muted">Save to</span>
                  <select data-save-to className={`${controlClass} min-h-11`} aria-label={`Save ${place.name} to`} value={saveTo} onChange={(event) => saveIn(place.googlePlaceId, event.target.value)}>
                    {place.city && !choices.some((choice) => choice.title.toLowerCase() === place.city!.toLowerCase()) ? <option value={newCity(place.city)}>New city: {place.city}</option> : null}
                    <option value={EVERYWHERE}>Everywhere</option>
                    {choices.map((choice) => (
                      <option key={choice.id} value={choice.id}>
                        {choice.title}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            ))}
          </ul>
          {allHere && chosen.length > 0 ? <label className="block text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">List</span>
            <select className={controlClass} value={listId} onChange={(event) => setListId(event.target.value)}>
              <option value="">Saved from posts</option>
              {lists.filter((list) => list.name !== "Saved from posts").map((list) => (
                <option key={list.id} value={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
          </label> : null}
          <Button
            variant="solid"
            className="min-h-11 w-full"
            data-save-post
            disabled={pending || chosen.length === 0}
            onClick={() => {
              onCommit(savePostPlacesAction(mapId, { places: chosen, link, listId: allHere ? listId || null : null }));
              onClose();
            }}
          >
            {chosen.length === 1 ? "Save 1 place" : `Save ${chosen.length} places`}
          </Button>
        </>
      ) : null}
    </form>
  );
}
