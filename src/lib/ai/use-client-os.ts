"use client";

import { useSyncExternalStore } from "react";

import { detectClientOs, type ClientOs } from "@/lib/ai/open-external";

function subscribe() {
  return () => undefined;
}

function getSnapshot(): ClientOs {
  return detectClientOs();
}

function getServerSnapshot(): ClientOs {
  return "desktop";
}

/** Client OS for link/intent choices. SSR and first paint use desktop. */
export function useClientOs(): ClientOs {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
