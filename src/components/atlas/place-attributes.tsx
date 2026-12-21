"use client";

import { useState } from "react";

import { IconTile } from "@/components/icons/icon";
import { resolveIconKey } from "@/lib/icons/catalog";
import { controlClass } from "@/components/ui";
import {
  FILTER_TAGS,
  ICON_GROUPS,
  PIN_ICONS,
  TAG_GROUPS,
  normalizeTagSlug,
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

export function PinIconPicker({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <div className="space-y-3">
      {ICON_GROUPS.map((group) => (
        <div key={group}>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">{group}</p>
          <div className="flex flex-wrap gap-1.5">
            {PIN_ICONS.filter((icon) => icon.group === group).map((icon) => {
              const active = selectedId === icon.id;
              return (
                <button
                  key={icon.id}
                  type="button"
                  aria-pressed={active}
                  aria-label={icon.label}
                  title={icon.label}
                  className={`grid h-10 min-w-10 place-items-center rounded-full px-2 text-lg ${active ? "bg-white ring-2 ring-sea" : "bg-paper-2"}`}
                  onClick={() => onSelect(active ? null : icon.id)}
                >
                  <IconTile name={resolveIconKey(icon.id)} size={22} />
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListEmojiPicker({ selected, onSelect }: { selected: string; onSelect: (emoji: string) => void }) {
  return (
    <div className="max-h-64 space-y-3 overflow-y-auto">
      {ICON_GROUPS.map((group) => (
        <div key={group}>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">{group}</p>
          <div className="flex flex-wrap gap-1.5">
            {PIN_ICONS.filter((icon) => icon.group === group).map((icon) => (
              <button
                key={icon.id}
                type="button"
                aria-label={icon.label}
                title={icon.label}
                className={`grid h-10 min-w-10 place-items-center rounded-full px-2 text-lg ${resolveIconKey(selected) === icon.id ? "bg-white ring-2 ring-sea" : "bg-card"}`}
                onClick={() => onSelect(icon.id)}
              >
                <IconTile name={resolveIconKey(icon.id)} size={22} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function PricePicker({ value, onChange }: { value: number | null; onChange: (level: number | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {[1, 2, 3, 4].map((level) => (
        <button
          key={level}
          type="button"
          aria-pressed={value === level}
          className={`h-10 rounded-full px-3 text-sm ${value === level ? "bg-accent text-accent-ink" : "bg-paper-2"}`}
          onClick={() => onChange(value === level ? null : level)}
        >
          {priceMarks(level)}
        </button>
      ))}
    </div>
  );
}

export function TagPicker({ tags, onChange }: { tags: string[]; onChange: (tags: string[]) => void }) {
  const [custom, setCustom] = useState("");
  const known = new Set(FILTER_TAGS.map((tag) => tag.id));
  const extras = tags.filter((tag) => !known.has(tag));

  function toggle(id: string) {
    onChange(tags.includes(id) ? tags.filter((tag) => tag !== id) : [...tags, id]);
  }

  return (
    <div className="space-y-3">
      {TAG_GROUPS.map((group) => (
        <div key={group}>
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted">{groupLabel[group]}</p>
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TAGS.filter((tag) => tag.group === group).map((tag) => {
              const active = tags.includes(tag.id);
              return (
                <button
                  key={tag.id}
                  type="button"
                  aria-pressed={active}
                  className={`h-9 rounded-full px-3 text-sm ${active ? "bg-accent text-accent-ink" : "bg-paper-2"}`}
                  onClick={() => toggle(tag.id)}
                >
                  {tag.label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      {extras.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {extras.map((tag) => (
            <button key={tag} type="button" className="h-9 rounded-full bg-accent px-3 text-sm text-accent-ink" onClick={() => toggle(tag)}>
              {tagLabel(tag)} ×
            </button>
          ))}
        </div>
      ) : null}
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const slug = normalizeTagSlug(custom);
          if (!slug) return;
          if (!tags.includes(slug)) onChange([...tags, slug]);
          setCustom("");
        }}
      >
        <input
          className={controlClass}
          value={custom}
          onChange={(event) => setCustom(event.target.value)}
          placeholder="Custom tag"
          aria-label="Custom tag"
        />
        <button type="submit" className="h-11 shrink-0 rounded-full bg-paper-2 px-3 text-sm font-medium">
          Add
        </button>
      </form>
    </div>
  );
}
