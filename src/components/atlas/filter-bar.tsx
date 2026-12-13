"use client";

import { useState, type ReactNode } from "react";

import { Modal } from "@/components/ui";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@/lib/domain/filters";
import type { AtlasSnapshot } from "@/lib/domain/types";
import {
  FILTER_TAGS,
  QUICK_FILTERS,
  TAG_GROUPS,
  priceMarks,
  tagLabel,
} from "@/lib/places/taxonomy";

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
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [sheetQuery, setSheetQuery] = useState("");
  const shown = visiblePlaces(snapshot, filters);
  const count = activeFilterCount(filters);
  const needle = sheetQuery.trim().toLowerCase();

  function toggleTag(tag: string) {
    const tags = filters.tags.includes(tag) ? filters.tags.filter((item) => item !== tag) : [...filters.tags, tag];
    onChange({ ...filters, tags });
  }

  return (
    <div className="pointer-events-none absolute left-3 right-3 top-[4.75rem] z-20 flex flex-col gap-2 lg:left-4 lg:right-auto lg:top-4 lg:max-w-xl">
      <div className="flex gap-2 overflow-x-auto pb-0.5">
        <button
          type="button"
          data-open-filters
          className="pointer-events-auto flex h-10 shrink-0 items-center gap-2 rounded-full bg-ink px-3 text-sm font-medium text-white shadow-sm"
          onClick={() => setOpen(true)}
        >
          Filters
          {count > 0 ? <span className="rounded-full bg-white/15 px-1.5 text-xs">· {count}</span> : null}
        </button>
        {QUICK_FILTERS.map((item) => (
          <Pill key={item.tag} active={filters.tags.includes(item.tag)} onClick={() => toggleTag(item.tag)} data-quick-filter={item.tag}>
            {item.label}
          </Pill>
        ))}
        <Pill
          active={filters.visit === "unvisited"}
          onClick={() => onChange({ ...filters, visit: filters.visit === "unvisited" ? "all" : "unvisited" })}
          data-quick-filter="unvisited"
        >
          Unvisited
        </Pill>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto">
        <span data-match-count className="pointer-events-none shrink-0 rounded-full bg-card/95 px-3 py-1 text-xs text-muted shadow-sm">
          Showing {shown.length} of {snapshot.places.length} places
        </span>
        {filters.tags.map((tag) => (
          <button
            key={tag}
            type="button"
            data-active-filter={tag}
            className="pointer-events-auto h-8 shrink-0 rounded-full bg-card px-2.5 text-xs shadow-sm"
            onClick={() => toggleTag(tag)}
          >
            {tagLabel(tag)} ×
          </button>
        ))}
        {filters.price != null ? (
          <button
            type="button"
            className="pointer-events-auto h-8 shrink-0 rounded-full bg-card px-2.5 text-xs shadow-sm"
            onClick={() => onChange({ ...filters, price: null })}
          >
            {priceMarks(filters.price)} ×
          </button>
        ) : null}
        {filters.visit !== "all" ? (
          <button
            type="button"
            className="pointer-events-auto h-8 shrink-0 rounded-full bg-card px-2.5 text-xs shadow-sm"
            onClick={() => onChange({ ...filters, visit: "all" })}
          >
            {filters.visit === "visited" ? "Visited" : "Unvisited"} ×
          </button>
        ) : null}
        {count > 0 ? (
          <button
            type="button"
            data-clear-filters
            className="pointer-events-auto h-8 shrink-0 rounded-full px-2 text-xs font-medium text-sea"
            onClick={() => onChange(emptyFilters)}
          >
            Clear all
          </button>
        ) : null}
      </div>
      {open ? (
        <Modal title="Filters" onClose={() => setOpen(false)}>
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Showing {shown.length} of {snapshot.places.length} places. Every selected tag must match.
            </p>
            <input
              className="h-11 w-full rounded-2xl border border-line bg-paper px-3 text-sm"
              value={sheetQuery}
              onChange={(event) => {
                setSheetQuery(event.target.value);
                onChange({ ...filters, query: event.target.value });
              }}
              placeholder="Search places or tags"
              aria-label="Filter places and tags"
            />
            {snapshot.lists.length > 0 ? (
              <section>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">List</p>
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.lists.map((list) => (
                    <TagButton
                      key={list.id}
                      active={filters.listId === list.id}
                      onClick={() => onChange({ ...filters, listId: filters.listId === list.id ? null : list.id })}
                    >
                      {list.emoji} {list.name}
                    </TagButton>
                  ))}
                </div>
              </section>
            ) : null}
            {snapshot.map.kind === "trip" && snapshot.days.length > 0 ? (
              <section>
                <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Day</p>
                <div className="flex flex-wrap gap-1.5">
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
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">{groupLabel[group]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {tags.map((tag) => (
                      <TagButton key={tag.id} active={filters.tags.includes(tag.id)} onClick={() => toggleTag(tag.id)} data-filter-tag={tag.id}>
                        {tag.label}
                      </TagButton>
                    ))}
                  </div>
                </section>
              );
            })}
            <section>
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Price</p>
              <div className="flex flex-wrap gap-1.5">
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
              <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">Visit status</p>
              <div className="flex flex-wrap gap-1.5">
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
            <button
              type="button"
              className="h-11 w-full rounded-full border border-line text-sm font-medium"
              onClick={() => {
                onChange(emptyFilters);
                setSheetQuery("");
              }}
            >
              Clear all
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function Pill({
  active,
  onClick,
  children,
  ...rest
}: {
  active: boolean;
  onClick: () => void;
  children: string;
  "data-quick-filter"?: string;
}) {
  return (
    <button
      type="button"
      {...rest}
      className={`pointer-events-auto h-10 shrink-0 rounded-full px-3 text-sm shadow-sm ${active ? "bg-ink text-white" : "bg-card/95"}`}
      onClick={onClick}
    >
      {children}
    </button>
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
      className={`h-9 rounded-full px-3 text-sm ${active ? "bg-ink text-white" : "bg-paper-2"}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
