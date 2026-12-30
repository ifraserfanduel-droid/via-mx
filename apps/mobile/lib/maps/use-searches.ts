import { searchGroups, type SearchEvent, type SearchGroup } from "@via-mx/shared/domain/searches";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { useEffect, useMemo, useState } from "react";

import { loadSearchEvents } from "@/lib/atlas/load-atlas";

/** What this person has asked an assistant for on the open map. Checked again whenever the places load. */
export function useSearches(snapshot: AtlasSnapshot | null, userId: string | null): SearchGroup[] {
  const [events, setEvents] = useState<readonly SearchEvent[]>([]);
  const mapId = snapshot?.map.id ?? null;
  const places = snapshot?.places;
  const lists = snapshot?.lists;
  useEffect(() => {
    if (!mapId || !userId || !places) return;
    let stale = false;
    loadSearchEvents(mapId, userId)
      .then((loaded) => {
        if (!stale) setEvents(loaded);
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [mapId, places, userId]);
  return useMemo(() => (places && lists ? searchGroups(events, places, lists) : []), [events, places, lists]);
}
