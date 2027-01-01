"use client";

import { listLabel } from "@via-mx/shared/domain/filing";
import { useState, type ReactNode } from "react";

import { IconWheel } from "@/components/atlas/icon-wheel";
import { IconTile, StoredIcon, ViaIcon } from "@/components/icons/icon";
import { Button, Modal, controlClass } from "@/components/ui";
import {
  activeFilterCount,
  emptyFilters,
  filterTagView,
  legendFilterActive,
  legendFilterTag,
  legendKeys,
  toggleLegendFilter,
  toggleSearch,
  visiblePlaces,
  type FilterContext,
  type MapFilters,
} from "@/lib/domain/filters";
import type { AtlasSnapshot } from "@/lib/domain/types";
import { iconLabel, matchIconKey, resolveIconKey } from "@/lib/icons/catalog";
import { mapEmojiContext } from "@/lib/places/locale";
import { FILTER_TAGS, TAG_GROUPS, priceMarks } from "@/lib/places/taxonomy";

const groupLabel: Record<(typeof TAG_GROUPS)[number], string> = {
  Dietary: "Dietary",
  "Food & Drink": "Food & Drink",
  "Vibe & Occasion": "Vibe",
  "Setting & Practical": "Setting",
  "Meal Time": "Meal Time",
  Cuisine: "Cuisine",
  "Place Type": "Place Type",
};

export function FilterBar({
  snapshot,
  filters,
  onChange,
  onAskAi,
  onExpand,
}: {
  snapshot: AtlasSnapshot & FilterContext;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
  /** Offered in place of the searches until there are some. */
  onAskAi: () => void;
  /** Called when the icons open, so a lowered panel can make room for them. */
  onExpand?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [iconsOpen, setIconsOpen] = useState(false);
  const [sheetQuery, setSheetQuery] = useState("");
  const shown = visiblePlaces(snapshot, filters);
  const count = activeFilterCount(filters);
  const newCount = snapshot.places.filter((place) => snapshot.newIds.has(place.id)).length;
  const otherCount = count - filters.searches.length - (filters.onlyNew ? 1 : 0);
  const icons = iconsOpen ? legendKeys(snapshot.places, snapshot.lists, mapEmojiContext(snapshot.map).countryCode) : [];
  const needle = sheetQuery.trim().toLowerCase();

  function toggleTag(tag: string) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag];
    onChange({ ...filters, tags });
  }

  const chosen = filters.tags.length > 0 ? (
    <div data-chosen-icons className="flex flex-wrap gap-1.5 px-3 pb-2">
      {filters.tags.map((tag) => {
        const { icon, label } = filterTagView(tag);
        return (
          <button key={tag} type="button" aria-label={`${label}, remove`} className={chipClass(true)} onClick={() => toggleTag(tag)}>
            {icon ? <IconTile name={icon} size={16} /> : null}
            {label} <span aria-hidden>×</span>
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <>
      <div data-filter-summary>
        <div className="flex gap-1.5 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            data-toggle-icons
            aria-expanded={iconsOpen}
            aria-label={otherCount > 0 ? `Icons and filters, ${otherCount} on` : "Icons and filters"}
            className={chipClass(otherCount > 0)}
            onClick={() => {
              if (!iconsOpen) onExpand?.();
              setIconsOpen(!iconsOpen);
            }}
          >
            <SlidersIcon />
            {otherCount > 0 ? otherCount : null}
            <Chevron up={iconsOpen} />
          </button>
          {newCount > 0 || filters.onlyNew ? (
            <button
              type="button"
              data-new-filter
              aria-pressed={filters.onlyNew}
              className={chipClass(filters.onlyNew)}
              onClick={() => onChange({ ...filters, onlyNew: !filters.onlyNew })}
            >
              New <span className="font-normal">{newCount}</span>
            </button>
          ) : null}
          {snapshot.searches.map((search) => (
            <button
              key={search.id}
              type="button"
              data-search-filter={search.id}
              aria-pressed={filters.searches.includes(search.id)}
              className={chipClass(filters.searches.includes(search.id))}
              onClick={() => onChange(toggleSearch(filters, search.id))}
            >
              {search.label} <span className="font-normal">{search.placeIds.length}</span>
            </button>
          ))}
          {snapshot.searches.length === 0 ? (
            <button type="button" className={chipClass(false)} onClick={onAskAi}>
              Ask AI to find places
            </button>
          ) : null}
        </div>
        {iconsOpen ? (
          <div data-icon-filters className="space-y-2 px-3 pb-2">
            {icons.length > 0 ? (
              <>
                <p className="text-xs font-semibold uppercase tracking-wide text-lilac">Icons on this map</p>
                <IconWheel>
                  {icons.map((key) => {
                    const name = resolveIconKey(key);
                    const active = legendFilterActive(filters, key);
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={active}
                        data-icon-filter={legendFilterTag(key)}
                        className={chipClass(active)}
                        onClick={() => onChange(toggleLegendFilter(filters, key))}
                      >
                        <IconTile name={name} size={16} />
                        {iconLabel(name)}
                      </button>
                    );
                  })}
                </IconWheel>
              </>
            ) : null}
            {chosen}
            <button type="button" data-open-filters className="link-btn text-xs text-rose" onClick={() => setOpen(true)}>
              More filters: price, visited, lists{snapshot.map.kind === "trip" ? ", days" : ""}
            </button>
          </div>
        ) : null}
        {iconsOpen ? null : chosen}
        {count > 0 ? (
          <div className="flex items-center justify-between px-3 pb-2 text-xs">
            <span data-match-count className="text-muted">
              Showing {shown.length} of {snapshot.places.length}
            </span>
            <button type="button" data-clear-filters className="font-semibold text-ink" onClick={() => onChange(emptyFilters)}>
              Clear
            </button>
          </div>
        ) : (
          <span data-match-count className="sr-only">
            Showing {shown.length} of {snapshot.places.length}
          </span>
        )}
      </div>
      {open ? (
        <Modal title="Filters" onClose={() => setOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Showing {shown.length} of {snapshot.places.length} places. Every selected tag must match.
            </p>
            <input
              className={controlClass}
              value={sheetQuery}
              onChange={(event) => {
                setSheetQuery(event.target.value);
                onChange({ ...filters, query: event.target.value });
              }}
              placeholder="Search places by name"
              aria-label="Filter places by name"
            />
            {snapshot.lists.length > 0 ? (
              <section>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lilac">List</p>
                <div className="flex flex-wrap gap-3">
                  {snapshot.lists.map((list) => (
                    <TagButton
                      key={list.id}
                      active={filters.listId === list.id}
                      onClick={() => onChange({ ...filters, listId: filters.listId === list.id ? null : list.id })}
                    >
                      <StoredIcon value={list.emoji} size={16} /> {listLabel(list)}
                    </TagButton>
                  ))}
                </div>
              </section>
            ) : null}
            {snapshot.map.kind === "trip" && snapshot.days.length > 0 ? (
              <section>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lilac">Day</p>
                <div className="flex flex-wrap gap-3">
                  {snapshot.days.map((day) => (
                    <TagButton
                      key={day.id}
                      active={filters.dayId === day.id}
                      onClick={() => onChange({ ...filters, dayId: filters.dayId === day.id ? null : day.id })}
                    >
                      Day {day.dayNumber}
                    </TagButton>
                  ))}
                </div>
              </section>
            ) : null}
            {TAG_GROUPS.map((group) => {
              const tags = FILTER_TAGS.filter((tag) => tag.group === group).filter(
                (tag) => !needle || tag.label.toLowerCase().includes(needle) || tag.id.includes(needle),
              );
              if (tags.length === 0) return null;
              return (
                <section key={group}>
                  <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lilac">{groupLabel[group]}</p>
                  <div className="flex flex-wrap gap-3">
                    {tags.map((tag) => (
                      <TagButton key={tag.id} active={filters.tags.includes(tag.id)} onClick={() => toggleTag(tag.id)} data-filter-tag={tag.id}>
                        {matchIconKey(tag.id) ? <ViaIcon name={matchIconKey(tag.id)!} size={14} className="mr-1" /> : null}
                        {tag.label}
                      </TagButton>
                    ))}
                  </div>
                </section>
              );
            })}
            <section>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lilac">Price</p>
              <div className="flex flex-wrap gap-3">
                {[1, 2, 3, 4].map((level) => (
                  <TagButton
                    key={level}
                    active={filters.price === level}
                    onClick={() => onChange({ ...filters, price: filters.price === level ? null : level })}
                  >
                    {priceMarks(level)}
                  </TagButton>
                ))}
              </div>
            </section>
            <section>
              <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lilac">Visit status</p>
              <div className="flex flex-wrap gap-3">
                {(
                  [
                    ["all", "All"],
                    ["unvisited", "Unvisited"],
                    ["visited", "Visited"],
                  ] as const
                ).map(([value, label]) => (
                  <TagButton key={value} active={filters.visit === value} onClick={() => onChange({ ...filters, visit: value })}>
                    {label}
                  </TagButton>
                ))}
              </div>
            </section>
            <Button
              type="button"
              onClick={() => {
                onChange(emptyFilters);
                setSheetQuery("");
              }}
            >
              Clear all
            </Button>
          </div>
        </Modal>
      ) : null}
    </>
  );
}

function chipClass(active: boolean) {
  return `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${
    active ? "border-accent bg-accent text-accent-ink" : "border-ink bg-card text-ink"
  }`;
}

function Chevron({ up }: { up: boolean }) {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d={up ? "M1 7l4-4 4 4" : "M1 3l4 4 4-4"} stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function SlidersIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7h16M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="9" cy="7" r="2.2" fill="currentColor" />
      <circle cx="15" cy="17" r="2.2" fill="currentColor" />
    </svg>
  );
}

function TagButton({
  active,
  onClick,
  children,
  ...rest
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  "data-filter-tag"?: string;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex items-center text-sm underline underline-offset-4 ${active ? "font-semibold text-rose decoration-rose" : "text-ink decoration-line"}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}