"use client";

import { useState } from "react";

import { openAsk } from "@/components/atlas/open-ask";
import { PREFERRED_AIS, playbookPrompt, type PreferredAi } from "@/lib/ai/launch";
import { PLATFORM_LABEL } from "@/lib/ai/platforms";
import type { ClientMap } from "@/lib/domain/types";
import { routePoints } from "@/lib/trips/route";

const PROVIDERS: PreferredAi[] = PREFERRED_AIS;

export function TripHandoff({
  map,
  preferredAi,
  onPreferredAi,
  onBrowseIdeas,
  onDismiss,
}: {
  map: ClientMap;
  preferredAi: PreferredAi | null;
  onPreferredAi: (provider: PreferredAi) => void;
  onBrowseIdeas: () => void;
  onDismiss: () => void;
}) {
  const [picked, setPicked] = useState<PreferredAi | null>(null);
  const [opened, setOpened] = useState(false);
  const provider = picked ?? preferredAi ?? "chatgpt";
  const label = PLATFORM_LABEL[provider];
  const points = routePoints(map.tripBrief);
  const routeLine = points
    .map((point) => {
      if (point.kind === "arrive") return `Arrive ${point.name}`;
      if (point.kind === "depart") return `Fly from ${point.name}`;
      return point.name;
    })
    .join(" → ");

  function choose(next: PreferredAi) {
    setPicked(next);
    setOpened(false);
    onPreferredAi(next);
    void fetch("/api/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ preferred_ai: next }),
    });
  }

  function build() {
    const prompt = playbookPrompt({ slug: "multi-stop-trip", mapName: map.title });
    openAsk({
      mapId: map.id,
      provider,
      prompt,
      summary: "Build this trip",
    });
    setOpened(true);
  }

  return (
    <div
      data-trip-handoff
      className="pointer-events-auto absolute left-3 right-3 top-[8.75rem] z-40 rounded-3xl border border-line bg-card p-4 shadow-[var(--shadow)] lg:left-4 lg:right-auto lg:top-20 lg:w-[24rem]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gold">Route saved</p>
          <h2 className="mt-1 font-serif text-2xl tracking-tight">Build this trip</h2>
        </div>
        <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-paper" onClick={onDismiss} aria-label="Dismiss">
          ×
        </button>
      </div>
      {routeLine ? <p className="mt-2 text-sm text-ink">{routeLine}</p> : null}
      <p className="mt-2 text-sm leading-6 text-muted">
        {label} reads this route, the dates and stays, and your taste profile, then pins iconic must-sees, food and drink, and the day-by-day plan.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {PROVIDERS.map((id) => (
          <button
            key={id}
            type="button"
            data-handoff-provider={id}
            className={`h-9 rounded-full px-3 text-sm font-medium ${id === provider ? "bg-accent text-accent-ink" : "bg-paper text-ink"}`}
            onClick={() => choose(id)}
          >
            {PLATFORM_LABEL[id]}
          </button>
        ))}
      </div>
      <button
        type="button"
        data-build-trip
        className="mt-3 flex h-11 w-full items-center justify-center rounded-full bg-accent px-4 text-sm font-medium text-accent-ink"
        onClick={build}
      >
        {opened ? `Opened in ${label}` : `Build this trip with ${label}`}
      </button>
      <button type="button" data-browse-ideas className="mt-2 h-10 w-full text-sm font-medium text-sea" onClick={onBrowseIdeas}>
        Browse must-see ideas
      </button>
    </div>
  );
}
