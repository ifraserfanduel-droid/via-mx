"use client";

import { controlClass } from "@/components/ui";
import type { SourceDraft } from "@/lib/domain/types";
import { classifyLink } from "@/lib/sources/link";

export interface HeardFromValue {
  kind: "" | "link" | "friend" | "own" | "article";
  url: string;
  friendName: string;
}

export const emptyHeard: HeardFromValue = { kind: "", url: "", friendName: "" };

export function heardSource(value: HeardFromValue): SourceDraft | null {
  if (value.kind === "friend" && value.friendName.trim()) {
    return { type: "friend", authorName: value.friendName.trim(), addedVia: "app", metadata: { kind: "friend_tip" } };
  }
  if (value.kind === "own") {
    return { type: "friend", authorName: "You", title: "Found it myself", addedVia: "app", metadata: { kind: "own_knowledge" } };
  }
  const url = value.url.trim();
  if ((value.kind === "link" || value.kind === "article") && url) {
    return { type: value.kind === "article" ? "blog" : classifyLink(url), url, addedVia: "app" };
  }
  return null;
}

export function HeardFrom({
  value,
  onChange,
  nudge,
}: {
  value: HeardFromValue;
  onChange: (value: HeardFromValue) => void;
  nudge?: boolean;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-semibold uppercase tracking-wide text-muted">Where did we hear about it?</legend>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["link", "A link"],
            ["friend", "A friend"],
            ["own", "Found it myself"],
            ["article", "Article or blog"],
          ] as const
        ).map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            className={`min-h-11 rounded-full px-3 text-sm ${value.kind === kind ? "bg-accent text-accent-ink" : "bg-paper-2 text-ink"}`}
            onClick={() => onChange({ ...value, kind: value.kind === kind ? "" : kind })}
          >
            {label}
          </button>
        ))}
      </div>
      {value.kind === "friend" ? (
        <input
          className={controlClass}
          placeholder='First name, like "Sofia"'
          value={value.friendName}
          onChange={(event) => onChange({ ...value, friendName: event.target.value })}
        />
      ) : null}
      {value.kind === "link" || value.kind === "article" ? (
        <input
          className={controlClass}
          placeholder={value.kind === "article" ? "https://…" : "Instagram, TikTok, or YouTube link"}
          value={value.url}
          onChange={(event) => onChange({ ...value, url: event.target.value })}
        />
      ) : null}
      {nudge && !heardSource(value) ? (
        <p className="text-sm text-muted">A source helps the group remember where this came from. Add it again to save without one.</p>
      ) : null}
    </fieldset>
  );
}
