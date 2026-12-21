"use client";

import { useEffect, useSyncExternalStore } from "react";

import { ViaIcon } from "@/components/icons/icon";
import { iconLabel, resolveIconKey } from "@/lib/icons/catalog";
import { presentSlices } from "@/lib/icons/present";
import {
  clearLegendFilters,
  emptyFilters,
  legendFilterActive,
  legendFilterCount,
  legendFilterTag,
  toggleLegendFilter,
  type MapFilters,
} from "@/lib/domain/filters";
import { placePinView } from "@/lib/places/pin-view";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

const OPEN_KEY = "via-mx:map-legend-open";
const openListeners = new Set<() => void>();
let legendOpenMemory: boolean | null = null;

function readLegendOpen(): boolean {
  if (legendOpenMemory !== null) return legendOpenMemory;
  try {
    return sessionStorage.getItem(OPEN_KEY) === "open";
  } catch {
    return false;
  }
}

function writeLegendOpen(next: boolean) {
  legendOpenMemory = next;
  try {
    sessionStorage.setItem(OPEN_KEY, next ? "open" : "closed");
  } catch {
    // Private mode can block storage. The in-memory value still toggles this tab.
  }
  openListeners.forEach((listener) => listener());
}

function subscribeLegendOpen(listener: () => void) {
  openListeners.add(listener);
  return () => openListeners.delete(listener);
}

export function mapLegendSlotClass(layout: "app" | "public"): string {
  const bottom = layout === "app" ? "bottom-[calc(7.5rem+0.75rem)] lg:bottom-4" : "bottom-3";
  return `pointer-events-none absolute left-3 z-20 max-w-[calc(100%-6.25rem)] lg:left-4 ${bottom}`;
}

export function MapLegend({
  places,
  lists,
  countryCode,
  filters = emptyFilters,
  onFiltersChange,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  countryCode?: string | null;
  filters?: MapFilters;
  onFiltersChange?: (filters: MapFilters) => void;
}) {
  const keys = legendKeys(places, lists, countryCode ?? null);
  const open = useSyncExternalStore(subscribeLegendOpen, readLegendOpen, () => false);
  const count = legendFilterCount(filters, keys);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") writeLegendOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (keys.length === 0) return null;

  return (
    <div className="pointer-events-auto relative" data-map-legend>
      <button
        type="button"
        data-map-legend-toggle
        className={`relative grid h-11 w-11 place-items-center rounded-full bg-card text-ink shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${count > 0 ? "ring-2 ring-[#E54877]" : ""}`}
        aria-expanded={open}
        aria-controls="map-legend-panel"
        aria-label={count > 0 ? `Map key, ${count} ${count === 1 ? "filter" : "filters"} on` : "Map key"}
        onClick={() => writeLegendOpen(!open)}
      >
        <ViaIcon name="map" size={22} />
        {count > 0 ? (
          <span
            data-legend-count={count}
            className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#E54877] px-1 text-[11px] font-semibold text-white"
            aria-hidden
          >
            {count}
          </span>
        ) : null}
      </button>
      {open ? (
        <div
          id="map-legend-panel"
          role="group"
          aria-label="Map key"
          data-map-legend-panel
          className="absolute bottom-full left-0 z-10 mb-1.5 flex max-h-[min(20rem,calc(100dvh-16rem))] w-max min-w-[10.5rem] max-w-[16rem] flex-col gap-1 overflow-y-auto overscroll-contain rounded-2xl bg-card/95 p-1.5 shadow-md backdrop-blur [touch-action:pan-y] [-webkit-overflow-scrolling:touch]"
          onWheel={(event) => event.stopPropagation()}
          onTouchMove={(event) => event.stopPropagation()}
        >
          {keys.map((key) => {
            const name = resolveIconKey(key);
            const label = iconLabel(name);
            const active = legendFilterActive(filters, key);
            const tag = legendFilterTag(key);
            return (
              <button
                key={key}
                type="button"
                aria-pressed={active}
                data-legend-filter={tag}
                data-legend-icon={key}
                className={`inline-flex min-h-11 items-center gap-2 self-stretch whitespace-nowrap rounded-xl border px-2.5 text-left text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  active ? "border-[#1F1D20] bg-[#1F1D20] text-[#F7F3EC]" : "border-black/10 bg-white text-zinc-900"
                }`}
                onClick={() => onFiltersChange?.(toggleLegendFilter(filters, key))}
              >
                <ViaIcon name={name} size={18} />
                {label}
              </button>
            );
          })}
          {count > 0 ? (
            <button
              type="button"
              data-clear-legend
              className="inline-flex min-h-11 items-center justify-center self-stretch rounded-xl px-2.5 text-sm font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              onClick={() => onFiltersChange?.(clearLegendFilters(filters, keys))}
            >
              Clear
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function legendKeys(places: PlaceRecord[], lists: ListRecord[], countryCode: string | null): string[] {
  const listById = new Map(lists.map((list) => [list.id, list]));
  const counts = new Map<string, number>();
  for (const place of places) {
    const view = placePinView(place, listById.get(place.listId), { countryCode });
    for (const slice of presentSlices(view.slices)) {
      counts.set(slice.key, (counts.get(slice.key) ?? 0) + slice.weight);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
}
