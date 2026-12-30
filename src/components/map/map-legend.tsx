"use client";

import type { SearchGroup } from "@via-mx/shared/domain/searches";
import { useEffect, useState, useSyncExternalStore } from "react";

import { IconTile, ViaIcon } from "@/components/icons/icon";
import { iconLabel, resolveIconKey } from "@/lib/icons/catalog";
import {
  clearLegendFilters,
  emptyFilters,
  legendFilterActive,
  legendFilterCount,
  legendFilterTag,
  legendKeys,
  toggleLegendFilter,
  toggleSearch,
  type MapFilters,
} from "@/lib/domain/filters";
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
  searches = [],
  filters = emptyFilters,
  onFiltersChange,
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  countryCode?: string | null;
  /** The viewer's own searches, shown before the icons. Public maps leave this out. */
  searches?: readonly SearchGroup[];
  filters?: MapFilters;
  onFiltersChange?: (filters: MapFilters) => void;
}) {
  const keys = legendKeys(places, lists, countryCode ?? null);
  const open = useSyncExternalStore(subscribeLegendOpen, readLegendOpen, () => false);
  const iconCount = legendFilterCount(filters, keys);
  const count = iconCount + filters.searches.length;
  const [iconsExpanded, setIconsExpanded] = useState(false);
  const hasSearches = searches.length > 0;
  const rowClass = (active: boolean) =>
    `inline-flex min-h-11 shrink-0 items-center gap-2 self-stretch rounded-xl border px-2.5 text-left text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
      active ? "border-accent bg-accent text-accent-ink" : "border-ink bg-card text-ink"
    }`;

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
          {hasSearches ? (
            <>
              <p className="px-1 text-xs font-semibold text-ink">Your searches</p>
              {searches.map((search) => (
                <button
                  key={search.id}
                  type="button"
                  aria-pressed={filters.searches.includes(search.id)}
                  data-legend-search={search.id}
                  className={rowClass(filters.searches.includes(search.id))}
                  onClick={() => onFiltersChange?.(toggleSearch(filters, search.id))}
                >
                  <span className="min-w-0 flex-1">{search.label}</span>
                  <span className="font-semibold">{search.placeIds.length}</span>
                </button>
              ))}
              <button
                type="button"
                data-legend-icons-toggle
                aria-expanded={iconsExpanded}
                className="inline-flex min-h-11 shrink-0 items-center justify-between self-stretch rounded-xl px-2.5 text-sm font-semibold text-ink"
                onClick={() => setIconsExpanded((value) => !value)}
              >
                Icons{iconCount > 0 ? ` · ${iconCount}` : ""}
                <span aria-hidden>{iconsExpanded ? "▲" : "▼"}</span>
              </button>
            </>
          ) : null}
          {(!hasSearches || iconsExpanded ? keys : []).map((key) => {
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
                className={`${rowClass(active)} whitespace-nowrap`}
                onClick={() => onFiltersChange?.(toggleLegendFilter(filters, key))}
              >
                <IconTile name={name} size={18} />
                {label}
              </button>
            );
          })}
          {count > 0 ? (
            <button
              type="button"
              data-clear-legend
              className="inline-flex min-h-11 items-center justify-center self-stretch rounded-xl px-2.5 text-sm font-semibold text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
              onClick={() => onFiltersChange?.({ ...clearLegendFilters(filters, keys), searches: [] })}
            >
              Clear
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
