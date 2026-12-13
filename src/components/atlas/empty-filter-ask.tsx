"use client";

import { openAsk } from "@/components/atlas/open-ask";
import { describeFilters, playbookPrompt, type PreferredAi } from "@/lib/ai/launch";
import { PLATFORM_LABEL } from "@/lib/ai/platforms";
import type { MapFilters } from "@/lib/domain/filters";

export function EmptyFilterAsk({
  mapId,
  mapName,
  filters,
  preferredAi,
}: {
  mapId: string;
  mapName: string;
  filters: MapFilters;
  preferredAi: PreferredAi | null;
}) {
  const provider = preferredAi ?? "chatgpt";
  const labels = describeFilters(filters);
  const phrase = labels.length ? labels.join(" + ") : "these filters";
  const prompt = playbookPrompt({
    slug: "fill-filtered-spots",
    mapName,
    filterLabels: labels,
    filters: filters.tags,
    priceLevel: filters.price,
  });

  return (
    <div data-empty-filters className="pointer-events-auto rounded-3xl border border-line bg-card/95 p-4 shadow-[var(--shadow)]">
      <p className="font-serif text-xl leading-snug">No saved spots match {phrase} yet</p>
      <button
        type="button"
        data-ask-fill
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-sea px-4 text-sm font-medium text-white"
        onClick={() =>
          openAsk({
            mapId,
            provider,
            prompt,
            summary: `Fill ${phrase}`,
          })
        }
      >
        <span className="rounded-full bg-white/15 px-2 py-0.5 text-xs">{PLATFORM_LABEL[provider]}</span>
        Ask {PLATFORM_LABEL[provider]} to find them
      </button>
    </div>
  );
}
