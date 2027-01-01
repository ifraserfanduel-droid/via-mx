"use client";

import { useState } from "react";

import { PostPlaces } from "@/components/atlas/post-places";
import { Button, controlClass } from "@/components/ui";
import { previewLinkAction, saveImportedLinkAction, type ActionResult } from "@/lib/actions/atlas";
import type { AtlasBundle, ListRecord, PlaceSearchResult, SourceDraft, SourceType } from "@/lib/domain/types";

interface LinkPreview {
  finalUrl: string;
  type: SourceType;
  title: string | null;
  authorName: string | null;
  snippet: string | null;
  siteName: string | null;
  note: string | null;
}

export function PasteLink({
  mapId,
  lists,
  placeId,
  pending,
  onCommit,
  onClose,
}: {
  mapId: string;
  lists: ListRecord[];
  placeId?: string | null;
  pending: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [matches, setMatches] = useState<PlaceSearchResult[]>([]);
  const [listId, setListId] = useState(lists[0]?.id ?? "");

  async function readLink() {
    setBusy(true);
    setError(null);
    const result = await previewLinkAction(url);
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setPreview(result.data.preview);
    setMatches(result.data.results);
    if (!note && result.data.preview.snippet) setNote(result.data.preview.snippet);
  }

  function save(match?: PlaceSearchResult) {
    if (!preview) return;
    const source: SourceDraft = {
      type: preview.type,
      url: preview.finalUrl,
      title: preview.title,
      snippet: preview.snippet,
      authorName: preview.authorName,
      addedVia: "paste_link",
    };
    onCommit(
      saveImportedLinkAction(mapId, {
        source,
        placeId: placeId ?? null,
        googlePlaceId: match?.googlePlaceId,
        name: match?.name,
        listId,
        lat: match?.lat,
        lng: match?.lng,
        address: match?.address,
        note,
      }),
    );
    onClose();
  }

  if (!placeId) return <PostPlaces mapId={mapId} lists={lists} pending={pending} onCommit={onCommit} onClose={onClose} />;

  return (
    <form
      className="space-y-3 rounded-2xl border border-line bg-card p-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (preview && placeId) save();
        else void readLink();
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">Add from a link</h3>
        <Button variant="ghost" className="h-11" onClick={onClose}>
          Close
        </Button>
      </div>
      <input className={controlClass} value={url} placeholder="https://www.tiktok.com/…" onChange={(event) => setUrl(event.target.value)} />
      <Button variant="solid" className="min-h-11" disabled={pending || busy || !url.trim()} type="submit">
        {busy ? "Reading…" : "Read link"}
      </Button>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {preview ? (
        <div className="space-y-2 text-sm">
          <p className="font-medium">{preview.title || preview.siteName || "Link read"}</p>
          {preview.note ? <p className="text-muted">{preview.note}</p> : null}
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">Note</span>
            <textarea className={controlClass} rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          {placeId ? (
            <button type="button" className="inline-flex min-h-11 items-center rounded-full bg-accent px-4 text-sm font-semibold text-accent-ink disabled:opacity-50" disabled={pending} onClick={() => save()}>
              Add this source
            </button>
          ) : (
            <>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-muted">List for a new place</span>
                <select className={controlClass} value={listId} onChange={(event) => setListId(event.target.value)}>
                  {lists.map((list) => (
                    <option key={list.id} value={list.id}>
                      {list.name}
                    </option>
                  ))}
                </select>
              </label>
              <ul className="space-y-2">
                {matches.map((match) => (
                  <li key={match.googlePlaceId} className="flex items-center justify-between gap-2">
                    <span>
                      {match.name}
                      <span className="block text-xs text-muted">{match.address}</span>
                    </span>
                    <Button variant="solid" className="min-h-11" disabled={pending} onClick={() => save(match)}>
                      Use
                    </Button>
                  </li>
                ))}
              </ul>
              {matches.length === 0 ? <p className="text-muted">No place match yet. Try another link, or add the place from search.</p> : null}
            </>
          )}
        </div>
      ) : null}
    </form>
  );
}
