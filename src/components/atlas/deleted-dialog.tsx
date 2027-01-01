"use client";

import { useEffect, useState } from "react";

import { Button, Modal } from "@/components/ui";
import { listDeletedPlacesAction, restorePlaceAction, type ActionResult } from "@/lib/actions/atlas";
import type { DeletedPlace } from "@/lib/deleted/service";
import type { AtlasBundle } from "@/lib/domain/types";

/** Places removed in the last 30 days, each with a way to put it back. */
export function DeletedDialog({
  mapId,
  onCommit,
  onClose,
}: {
  mapId: string;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  onClose: () => void;
}) {
  const [places, setPlaces] = useState<DeletedPlace[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let open = true;
    void listDeletedPlacesAction(mapId).then((result) => {
      if (!open) return;
      if (result.ok) setPlaces(result.data);
      else setError(result.error);
    });
    return () => {
      open = false;
    };
  }, [mapId]);

  async function restore(place: DeletedPlace) {
    setBusyId(place.id);
    setError(null);
    const result = await restorePlaceAction(mapId, place.id);
    setBusyId(null);
    if (!result.ok) return setError(result.error);
    setPlaces((current) => current?.filter((item) => item.id !== place.id) ?? null);
    onCommit(Promise.resolve(result));
  }

  return (
    <Modal title="Recently deleted" onClose={onClose}>
      <div className="space-y-4" data-deleted>
        <p className="text-sm text-muted">Places removed in the last 30 days, including any your AI removed. Notes and plan stops come back too.</p>
        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
        {!places && !error ? <p className="text-sm text-muted">Loading…</p> : null}
        {places?.length === 0 ? <p className="text-sm">Nothing to put back.</p> : null}
        <ul className="divide-y divide-line">
          {places?.map((place) => (
            <li key={place.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0">
                <span className="block truncate font-medium">{place.name}</span>
                <span className="block text-xs text-muted">
                  {place.listName ? `${place.listName} · ` : ""}
                  {new Date(place.deletedAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                </span>
              </span>
              <Button variant="line" data-restore={place.name} aria-label={`Put back ${place.name}`} disabled={busyId !== null} onClick={() => void restore(place)}>
                {busyId === place.id ? "One moment…" : "Put back"}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}
