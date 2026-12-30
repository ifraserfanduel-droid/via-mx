"use client";

import { searchGroups, type SearchEvent, type SearchGroup } from "@via-mx/shared/domain/searches";
import { useEffect, useMemo, useState } from "react";

import type { AtlasSnapshot } from "@/lib/domain/types";

const NO_EVENTS: readonly SearchEvent[] = [];

/** What this person has asked an assistant for on the open map. Read again each time the map refreshes. */
export function useSearches(snapshot: AtlasSnapshot | null, refreshKey: number): SearchGroup[] {
  const [loaded, setLoaded] = useState<{ mapId: string; events: readonly SearchEvent[] } | null>(null);
  const mapId = snapshot?.map.id ?? null;
  useEffect(() => {
    if (!mapId) return;
    const request = new AbortController();
    fetch(`/api/maps/${mapId}/searches`, { signal: request.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { events?: SearchEvent[] } | null) => {
        if (body?.events) setLoaded({ mapId, events: body.events });
      })
      .catch(() => undefined);
    return () => request.abort();
  }, [mapId, refreshKey]);
  const events = loaded && loaded.mapId === mapId ? loaded.events : NO_EVENTS;
  const places = snapshot?.places;
  const lists = snapshot?.lists;
  return useMemo(() => (places && lists ? searchGroups(events, places, lists) : []), [events, places, lists]);
}
