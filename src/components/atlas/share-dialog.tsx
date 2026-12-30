"use client";

import { SHARE_TITLE_LIMIT, type MapShare, type ShareDraft } from "@via-mx/shared/domain/shares";
import { useState } from "react";

import { StoredIcon } from "@/components/icons/icon";
import { Button, Modal, controlClass } from "@/components/ui";
import type { ActionResult } from "@/lib/actions/atlas";
import { deleteShareAction, saveShareAction } from "@/lib/actions/shares";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

/** Names a version of a map and picks its places. The map itself stays private. */
export function ShareDialog({
  start,
  updatedAt,
  places,
  lists,
  onClose,
  onChanged,
}: {
  start: ShareDraft;
  /** When this version was last saved, so places added since stand out. */
  updatedAt: string | null;
  places: readonly PlaceRecord[];
  lists: readonly ListRecord[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const [draft, setDraft] = useState(start);
  const [saved, setSaved] = useState<MapShare | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const chosen = new Set(draft.placeIds);
  // Fixed when the screen opens, so nothing moves while someone is ticking.
  const [ordered] = useState(() => {
    const picked = new Set(places.filter((place) => start.placeIds.includes(place.id)).map((place) => place.listId));
    return [...lists.filter((list) => picked.has(list.id)), ...lists.filter((list) => !picked.has(list.id))];
  });

  async function run<T>(work: Promise<ActionResult<T>>, done: (data: T) => void) {
    setBusy(true);
    setError(null);
    const result = await work.catch(() => ({ ok: false as const, error: "Something went wrong. Try again." }));
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    done(result.data);
    onChanged();
  }

  function save() {
    const known = new Set(places.map((place) => place.id));
    void run(saveShareAction({ ...draft, placeIds: draft.placeIds.filter((id) => known.has(id)) }), setSaved);
  }

  if (saved) {
    const url = `${window.location.origin}/m/${saved.slug}`;
    return (
      <Modal title={saved.isPublic ? "Ready to share" : "Saved, switched off"} onClose={onClose}>
        <div className="space-y-3">
          <p className="font-medium">{saved.title}</p>
          {saved.isPublic ? (
            <>
              <p className="break-all text-sm text-muted" data-share-url>{url}</p>
              <div className="flex gap-3">
                <Button variant="solid" onClick={() => void navigator.clipboard.writeText(url).then(() => setCopied(true))}>
                  {copied ? "Copied" : "Copy link"}
                </Button>
                <a className="inline-flex h-11 items-center text-sm font-medium text-sea" href={url} target="_blank" rel="noreferrer">
                  See what others see
                </a>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Nobody else can open it.</p>
          )}
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={draft.id ? "Edit shared version" : "Share these places"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <p className="text-sm text-muted">Your map stays private. People only see the places you tick.</p>
        <input
          className={controlClass}
          value={draft.title}
          maxLength={SHARE_TITLE_LIMIT}
          aria-label="Name"
          placeholder="Name, such as Edinburgh: Vegan"
          onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
          required
        />
        <Tick label="Share" note={draft.isPublic ? "Anyone with the link can open it" : "Off: nobody else can open it"} on={draft.isPublic} onChange={(isPublic) => setDraft((current) => ({ ...current, isPublic }))} />
        {draft.isPublic ? (
          <Tick label="Show in Discover" note="Other travellers can find it" on={draft.inDiscover} onChange={(inDiscover) => setDraft((current) => ({ ...current, inDiscover }))} />
        ) : null}
        <Tick label="Include why I added each place" note="Never your personal notes or visits" on={draft.includeNotes} onChange={(includeNotes) => setDraft((current) => ({ ...current, includeNotes }))} />
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium" data-share-count>
            {draft.placeIds.length} of {places.length} places
          </p>
          <Button onClick={() => setDraft((current) => ({ ...current, placeIds: current.placeIds.length > 0 ? [] : places.map((place) => place.id) }))}>
            {draft.placeIds.length > 0 ? "Untick all" : "Tick all"}
          </Button>
        </div>
        <div className="max-h-[36dvh] space-y-3 overflow-y-auto border border-line p-3">
          {ordered.map((list) => {
            const inList = places.filter((place) => place.listId === list.id);
            if (inList.length === 0) return null;
            return (
              <fieldset key={list.id}>
                <legend className="flex items-center gap-2 text-sm text-muted">
                  <StoredIcon value={list.emoji} size={18} /> {list.name}
                </legend>
                {inList.map((place) => (
                  <label key={place.id} className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      checked={chosen.has(place.id)}
                      onChange={() =>
                        setDraft((current) => ({
                          ...current,
                          placeIds: chosen.has(place.id) ? current.placeIds.filter((id) => id !== place.id) : [...current.placeIds, place.id],
                        }))
                      }
                    />
                    <span className="flex-1">{place.name}</span>
                    {updatedAt && !chosen.has(place.id) && place.createdAt > updatedAt ? <span className="text-xs font-semibold text-rose">Added since</span> : null}
                  </label>
                ))}
              </fieldset>
            );
          })}
        </div>
        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
        <div className="flex items-center justify-between">
          <Button type="submit" variant="solid" disabled={busy || draft.placeIds.length === 0 || draft.title.trim().length === 0}>
            {busy ? "Saving…" : draft.id || !draft.isPublic ? "Save" : "Create link"}
          </Button>
          {draft.id ? (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => {
                if (!window.confirm(`Delete ${draft.title}? The link stops working. Your map stays as it is.`)) return;
                void run(deleteShareAction(draft.id!), onClose);
              }}
            >
              Delete this version
            </Button>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}

function Tick({ label, note, on, onChange }: { label: string; note: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
      <span>
        <span className="block font-medium">{label}</span>
        <span className="block text-xs text-muted">{note}</span>
      </span>
      <input type="checkbox" role="switch" className="h-5 w-5 shrink-0" checked={on} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}
