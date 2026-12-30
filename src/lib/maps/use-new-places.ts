"use client";

import { isNewPlace, seenKey } from "@via-mx/shared/domain/new-places";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import type { PlaceRecord } from "@/lib/domain/types";

const STORE_KEY = "via-mx:seen-places";
const MAX_REMEMBERED = 150;
const listeners = new Set<() => void>();
let memory: string | null = null;

function readSeen(): string {
  if (memory !== null) return memory;
  try {
    memory = localStorage.getItem(STORE_KEY) ?? "";
  } catch {
    memory = "";
  }
  return memory;
}

function markSeen(id: string) {
  const seen = readSeen().split(",").filter(Boolean);
  if (seen.includes(seenKey(id))) return;
  memory = [...seen, seenKey(id)].slice(-MAX_REMEMBERED).join(",");
  try {
    localStorage.setItem(STORE_KEY, memory);
  } catch {
    // Private mode can block storage. The in-memory value still clears the mark in this tab.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Ids of the places to mark as new. Opening a place clears its mark, but it stays listed until it is closed. */
export function useNewPlaces(places: readonly PlaceRecord[], selectedId: string | null): ReadonlySet<string> {
  // Null while rendering on the server, so places already opened never flash as new.
  const stored = useSyncExternalStore<string | null>(subscribe, readSeen, () => null);
  const [shownAt] = useState(() => Date.now());
  useEffect(() => {
    if (selectedId) markSeen(selectedId);
  }, [selectedId]);
  return useMemo(() => {
    if (stored === null) return new Set<string>();
    const seen = new Set(stored.split(","));
    const open = selectedId ? seenKey(selectedId) : null;
    if (open) seen.delete(open);
    return new Set(places.filter((place) => isNewPlace(place, seen, shownAt)).map((place) => place.id));
  }, [places, stored, selectedId, shownAt]);
}
