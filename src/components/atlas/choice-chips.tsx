"use client";

import { ViaIcon } from "@/components/icons/icon";
import type { IconName } from "@/lib/icons/catalog";

export function ChoiceChips({
  label,
  options,
  selected,
  onToggle,
  icons,
}: {
  label: string;
  options: readonly string[];
  selected: readonly string[];
  onToggle: (option: string) => void;
  /** Draws an icon in front of each option listed here. */
  icons?: Partial<Record<string, IconName>>;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = selected.includes(option);
          const icon = icons?.[option];
          return (
            <button
              key={option}
              type="button"
              aria-pressed={on}
              className={`h-10 rounded-full px-3 text-sm ${icon ? "inline-flex items-center gap-2" : ""} ${on ? "bg-accent text-accent-ink" : "bg-paper text-ink"}`}
              onClick={() => onToggle(option)}
            >
              {icon ? <ViaIcon name={icon} size={20} /> : null}
              {option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function toggleChip(current: string[], option: string, exclusive?: string): string[] {
  if (exclusive && option === exclusive) return current.includes(option) ? [] : [option];
  const withoutExclusive = exclusive ? current.filter((item) => item !== exclusive) : current;
  return withoutExclusive.includes(option)
    ? withoutExclusive.filter((item) => item !== option)
    : [...withoutExclusive, option];
}
