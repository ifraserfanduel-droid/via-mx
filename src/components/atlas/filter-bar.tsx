"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";

import { StoredIcon, ViaIcon } from "@/components/icons/icon";
import { Button, Modal, controlClass } from "@/components/ui";
import { activeFilterCount, emptyFilters, visiblePlaces, type MapFilters } from "@/lib/domain/filters";
import {
  DEFAULT_QUICK_FILTER_IDS,
  QUICK_FILTER_LIMIT,
  getQuickFilterIdsServerSnapshot,
  getQuickFilterIdsSnapshot,
  quickFilterLabel,
  subscribeQuickFilterIds,
  writeQuickFilterIds,
} from "@/lib/domain/quick-filters";
import type { AtlasSnapshot } from "@/lib/domain/types";
import { matchIconKey } from "@/lib/icons/catalog";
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
}: {
  snapshot: AtlasSnapshot;
  filters: MapFilters;
  onChange: (filters: MapFilters) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editQuick, setEditQuick] = useState(false);
  const quickIds = useSyncExternalStore(subscribeQuickFilterIds, getQuickFilterIdsSnapshot, getQuickFilterIdsServerSnapshot);
  const [draftQuickIds, setDraftQuickIds] = useState<string[]>([...DEFAULT_QUICK_FILTER_IDS]);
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
      <div data-filter-summary>
        <div className="flex gap-1.5 overflow-x-auto px-3 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button type="button" data-open-filters className={chipClass(count > 0)} onClick={() => setOpen(true)}>
            <SlidersIcon />
            Filter{count > 0 ? ` · ${count}` : ""}
          </button>
          {quickIds.map((id) => (
            <button
              key={id}
              type="button"
              data-active-filter={filters.tags.includes(id) ? id : undefined}
              data-quick-filter={id}
              className={chipClass(filters.tags.includes(id))}
              onClick={() => toggleTag(id)}
            >
              {quickFilterLabel(id)}
            </button>
          ))}
          <button
            type="button"
            data-quick-filter="unvisited"
            data-active-filter={filters.visit === "unvisited" ? "unvisited" : undefined}
            className={chipClass(filters.visit === "unvisited")}
            onClick={() => onChange({ ...filters, visit: filters.visit === "unvisited" ? "all" : "unvisited" })}
          >
            Unvisited
          </button>
          <button
            type="button"
            data-edit-quick-filters
            className={chipClass(false)}
            onClick={() => {
              setDraftQuickIds(quickIds);
              setEditQuick(true);
            }}
          >
            Edit
          </button>
        </div>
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
      {editQuick ? (
        <Modal title="Quick filters" onClose={() => setEditQuick(false)}>
          <div className="flex max-h-[min(70dvh,32rem)] flex-col" data-quick-filter-editor>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain pb-3 [touch-action:pan-y]">
              <p className="text-sm text-muted">
                Choose up to {QUICK_FILTER_LIMIT} tags for the pill row. Unvisited stays on the row.
              </p>
              {TAG_GROUPS.map((group) => {
                const tags = FILTER_TAGS.filter((tag) => tag.group === group);
                return (
                  <section key={group}>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-lilac">{groupLabel[group]}</p>
                    <div className="flex flex-wrap gap-3">
                      {tags.map((tag) => {
                        const active = draftQuickIds.includes(tag.id);
                        const blocked = !active && draftQuickIds.length >= QUICK_FILTER_LIMIT;
                        return (
                          <TagButton
                            key={tag.id}
                            active={active}
                            onClick={() => {
                              if (blocked) return;
                              setDraftQuickIds((current) =>
                                current.includes(tag.id) ? current.filter((id) => id !== tag.id) : [...current, tag.id],
                              );
                            }}
                          >
                            {quickFilterLabel(tag.id)}
                          </TagButton>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-4 border-t border-line pt-3">
              <Button
                type="button"
                onClick={() => {
                  writeQuickFilterIds(draftQuickIds);
                  setEditQuick(false);
                }}
              >
                Save
              </Button>
              <Button type="button" variant="ghost" onClick={() => setDraftQuickIds([...DEFAULT_QUICK_FILTER_IDS])}>
                Reset defaults
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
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
                      <StoredIcon value={list.emoji} size={16} /> {list.name}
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
    active ? "border-[#1F1D20] bg-[#1F1D20] text-[#F7F3EC]" : "border-black/10 bg-white text-zinc-900"
  }`;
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