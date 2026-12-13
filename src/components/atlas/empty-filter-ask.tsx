"use client";

import { openAsk } from "@/components/atlas/open-ask";
import { AiBrandLogos } from "@/components/ui/ai-brand-logos";
import { describeFilters, playbookPrompt, type PreferredAi } from "@/lib/ai/launch";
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
    <div data-empty-filters className="border border-line bg-card p-4">
      <p className="font-serif text-lg leading-snug">No saved spots match {phrase} yet</p>
      <button
        type="button"
        data-ask-fill
        className="link-btn mt-3 inline-flex items-center gap-2 text-rose"
        onClick={() =>
          openAsk({
            mapId,
            provider,
            prompt,
            summary: `Fill ${phrase}`,
          })
        }
      >
        <AiBrandLogos size={14} />
        Ask AI to find them
      </button>
    </div>
  );
}