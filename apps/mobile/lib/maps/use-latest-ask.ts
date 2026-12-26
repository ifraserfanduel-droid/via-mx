import type { PlaceRecord } from "@via-mx/shared/domain/types";
import { useEffect, useState } from "react";

import { loadAskEvents } from "@/lib/atlas/load-atlas";
import { latestAskPlaceIds } from "@/lib/maps/latest-ask";

/** Ids of the places added by the most recent question to an assistant. Checked again whenever the places load. */
export function useLatestAsk(mapId: string | null, places: readonly PlaceRecord[] | undefined): ReadonlySet<string> {
  const [ids, setIds] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => {
    if (!mapId || !places) return;
    let stale = false;
    loadAskEvents(mapId)
      .then((events) => {
        if (!stale) setIds(new Set(latestAskPlaceIds(events)));
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [mapId, places]);
  return ids;
}
