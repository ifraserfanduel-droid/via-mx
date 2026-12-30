import * as SecureStore from "expo-secure-store";
import { useEffect, useMemo, useState } from "react";

import type { PlaceRecord } from "@via-mx/shared/domain/types";

import { isNewPlace, seenKey } from "@via-mx/shared/domain/new-places";

const STORE_KEY = "viamx.seen-places";
const MAX_REMEMBERED = 150;

/** Ids of the places to mark as new. Opening a place clears its mark. */
export function useNewPlaces(places: readonly PlaceRecord[], selectedId: string | null): ReadonlySet<string> {
  // Null until loaded, so places already opened never flash as new.
  const [seen, setSeen] = useState<ReadonlySet<string> | null>(null);
  const [changed, setChanged] = useState(false);
  // Places added after this are newer still, so one reading of the clock is enough.
  const [shownAt] = useState(() => Date.now());

  useEffect(() => {
    void SecureStore.getItemAsync(STORE_KEY)
      .catch(() => null)
      .then((raw) => setSeen(new Set(raw ? raw.split(",") : [])));
  }, []);

  const opened = places.find((place) => place.id === selectedId);
  if (seen && opened && !seen.has(seenKey(opened.id))) {
    setSeen(new Set([...seen, seenKey(opened.id)].slice(-MAX_REMEMBERED)));
    setChanged(true);
  }

  useEffect(() => {
    if (!seen || !changed) return;
    void SecureStore.setItemAsync(STORE_KEY, [...seen].join(",")).catch(() => undefined);
  }, [seen, changed]);

  return useMemo(
    () => new Set(seen ? places.filter((place) => isNewPlace(place, seen, shownAt)).map((place) => place.id) : []),
    [places, seen, shownAt],
  );
}
