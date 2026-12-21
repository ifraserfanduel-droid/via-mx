"use client";

import { useSyncExternalStore } from "react";

import type { PaletteName } from "@via-mx/shared/theme/mode";

/**
 * Google applies web map colours from a Cloud map style that is attached to a map id, so each palette
 * needs its own id. Each variable is optional: a palette without one keeps the default map id.
 * (Written out in full because Next only inlines NEXT_PUBLIC variables that are referenced by name.)
 */
const PALETTE_MAP_IDS: Record<PaletteName, string | undefined> = {
  "lcd-sage": process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_LCD_SAGE,
  "lcd-backlit": process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_LCD_BACKLIT,
  "pixel-paper": process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID_PIXEL_PAPER,
};

function currentPalette(): PaletteName | null {
  const value = document.documentElement.getAttribute("data-palette");
  return value && value in PALETTE_MAP_IDS ? (value as PaletteName) : null;
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] });
  return () => observer.disconnect();
}

/** The map id for the palette on screen, or the default one when that palette has none configured. */
export function usePaletteMapId(defaultMapId: string): string {
  const palette = useSyncExternalStore(subscribe, currentPalette, () => null);
  return (palette && PALETTE_MAP_IDS[palette]) || defaultMapId;
}
