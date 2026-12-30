"use client";

import type { MapShare } from "@via-mx/shared/domain/shares";
import { useEffect, useState } from "react";

import { listSharesAction, saveShareAction } from "@/lib/actions/shares";

/** The versions shared from one map, each with its own off switch. Hidden until there is one. */
export function MyShares({ mapId, mapTitle, onEdit }: { mapId: string; mapTitle: string; onEdit: (share: MapShare) => void }) {
  const [shares, setShares] = useState<MapShare[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    void listSharesAction(mapId).then((result) => {
      if (cancel) return;
      if (result.ok) setShares(result.data);
      else setError(result.error);
    });
    return () => {
      cancel = true;
    };
  }, [mapId]);

  async function flip(share: MapShare) {
    setBusyId(share.id);
    const result = await saveShareAction({ ...share, isPublic: !share.isPublic });
    setBusyId(null);
    setError(result.ok ? null : result.error);
    if (!result.ok) return;
    setShares((current) => current.map((item) => (item.id === share.id ? result.data : item)));
  }

  if (shares.length === 0 && !error) return null;

  return (
    <section className="space-y-2" data-my-shares>
      <h3 className="font-medium">Shared from {mapTitle}</h3>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <ul className="space-y-2">
        {shares.map((share) => (
          <li key={share.id} className="flex items-center justify-between gap-3 bg-paper px-3 py-2">
            <button type="button" className="min-h-11 flex-1 text-left" aria-label={`Edit ${share.title}`} onClick={() => onEdit(share)}>
              <span className="block font-medium">{share.title}</span>
              <span className="block text-sm text-muted">
                {share.placeIds.length === 1 ? "1 place" : `${share.placeIds.length} places`}
                {share.isPublic ? (share.inDiscover ? " · in Discover" : " · link only") : " · off"}
              </span>
            </button>
            <input
              type="checkbox"
              role="switch"
              className="h-5 w-5"
              aria-label={`Share ${share.title}`}
              checked={share.isPublic}
              disabled={busyId === share.id}
              onChange={() => void flip(share)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
