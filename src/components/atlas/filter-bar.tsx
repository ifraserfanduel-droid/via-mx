"use client";

import { useState, type ReactNode } from "react";

import { Button, Modal, controlClass } from "@/components/ui";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@/lib/domain/filters";
import type { AtlasSnapshot } from "@/lib/domain/types";
import {
  FILTER_TAGS,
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
  shifted = false,
  ideas = false,
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
  shifted?: boolean;
  ideas?: boolean;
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
    <>
      <div
        className={`pointer-events-none absolute inset-x-3 z-20 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line pb-2 lg:inset-x-auto lg:left-4 lg:right-16 lg:max-w-2xl ${
          ideas ? "top-[16.5rem] lg:top-56" : shifted ? "top-[8.25rem] lg:top-16" : "top-[4.75rem] lg:top-4"
        }`}
        data-filter-summary
      >
        <button
          type="button"
          data-open-filters
          className="link-btn pointer-events-auto text-rose"
          onClick={() => setOpen(true)}
        >
          Filter{count > 0 ? ` · ${count}` : ""}
        </button>
        <span data-match-count className="pointer-events-none text-xs text-muted">
          {shown.length} / {snapshot.places.length} shown
        </span>
        {filters.tags.map((tag) => (
          <button key={tag} type="button" data-active-filter={tag} className="filter-chip pointer-events-auto" onClick={() => toggleTag(tag)}>
            {tagLabel(tag)} ×
          </button>
        ))}
        {filters.price != null ? (
          <button type="button" className="filter-chip pointer-events-auto" onClick={() => onChange({ ...filters, price: null })}>
            {priceMarks(filters.price)} ×
          </button>
        ) : null}
        {filters.visit !== "all" ? (
          <button type="button" className="filter-chip pointer-events-auto" onClick={() => onChange({ ...filters, visit: "all" })}>
            {filters.visit === "visited" ? "Visited" : "Unvisited"} ×
          </button>
        ) : null}
        {count > 0 ? (
          <button type="button" data-clear-filters className="link-btn pointer-events-auto text-rose text-xs" onClick={() => onChange(emptyFilters)}>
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
                      {list.emoji} {list.name}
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
      className={`text-sm underline underline-offset-4 ${active ? "font-semibold text-rose decoration-rose" : "text-ink decoration-line"}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
}