"use client";

import { useState } from "react";

import type { PlaceSourceRecord, PlanSettings } from "@/lib/domain/types";
import {
  credibilityStatus,
  creatorFollowersOf,
  sourceCredibilityInput,
  viewsOf,
} from "@/lib/credibility/filter";
import { credibleCreatorSettings } from "@/lib/credibility/settings";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

const SENTIMENT_LABEL: Record<SourceVerdictRecord["sentiment"], string> = {
  positive: "Positive",
  mixed: "Mixed",
  neutral: "Neutral",
  negative: "Negative",
};

const MS_DAY = 24 * 60 * 60 * 1000;

export function SourceVerdictBlock({
  source,
  verdict,
  settings,
  onAskRefresh,
}: {
  source: PlaceSourceRecord;
  verdict: SourceVerdictRecord | null;
  settings?: PlanSettings | null;
  onAskRefresh?: (prompt: string) => void;
}) {
  const status = credibilityStatus(sourceCredibilityInput(source), settings);
  const thresholds = credibleCreatorSettings(settings);
  const followers = creatorFollowersOf(sourceCredibilityInput(source));
  const views = viewsOf(sourceCredibilityInput(source));
  const [nowMs] = useState(() => Date.now());
  const checkedMs = verdict ? Date.parse(verdict.checkedAt) : NaN;
  const ageDays = Number.isFinite(checkedMs) ? (nowMs - checkedMs) / MS_DAY : null;
  const stale = ageDays != null && ageDays >= 90;

  return (
    <div className="mt-1.5 space-y-1 text-sm">
      {status === "unverified" ? (
        <p className="text-xs text-muted">
          Unverified creator · unknown followers/views (counts at {Math.round(0.35 * 100)}% weight; threshold{" "}
          {thresholds.minFollowers.toLocaleString()}+ followers or {thresholds.minViews.toLocaleString()}+ views)
        </p>
      ) : null}
      {status === "below_threshold" ? (
        <p className="text-xs text-muted">
          Below credible threshold
          {followers != null ? ` · ${followers.toLocaleString()} followers` : ""}
          {views != null ? ` · ${views.toLocaleString()} views` : ""}
        </p>
      ) : null}
      {status === "credible" && (followers != null || views != null) ? (
        <p className="text-xs text-muted">
          {source.authorHandle ? `@${source.authorHandle.replace(/^@+/, "")}` : "Creator"}
          {followers != null ? ` · ${followers.toLocaleString()} followers` : ""}
          {views != null ? ` · ${views.toLocaleString()} views` : ""}
        </p>
      ) : null}
      {verdict ? (
        <>
          <p>
            <span className="font-medium">{SENTIMENT_LABEL[verdict.sentiment]}</span>
            <span className="text-muted"> · {verdict.summary}</span>
          </p>
          {verdict.highlights.length > 0 ? (
            <p className="text-xs text-muted">{verdict.highlights.join(" · ")}</p>
          ) : null}
          {verdict.warnings.length > 0 ? (
            <p className="text-xs text-muted">Watch: {verdict.warnings.join(" · ")}</p>
          ) : null}
          <p className="text-xs text-muted">
            Checked {formatChecked(verdict.checkedAt)}
            {verdict.aiClientName ? ` by ${verdict.aiClientName}` : ""}
            {stale ? " · refresh recommended" : ""}
          </p>
          {stale && onAskRefresh ? (
            <button
              type="button"
              className="text-xs font-medium text-sea underline"
              onClick={() =>
                onAskRefresh(
                  `Review the sources for this place and update their verdicts (source ${source.id}). Use list_sources_needing_review and add_source_verdict.`,
                )
              }
            >
              Ask AI to refresh
            </button>
          ) : null}
        </>
      ) : (
        <p className="text-xs text-muted">Not reviewed yet</p>
      )}
    </div>
  );
}

export function CredibleCreatorQuotes({
  sources,
  verdicts,
  settings,
}: {
  sources: PlaceSourceRecord[];
  verdicts: SourceVerdictRecord[];
  settings?: PlanSettings | null;
}) {
  const current = new Map<string, SourceVerdictRecord>();
  for (const verdict of [...verdicts].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))) {
    if (!current.has(verdict.sourceId)) current.set(verdict.sourceId, verdict);
  }
  const quotes = sources
    .filter((source) => ["tiktok", "instagram", "youtube", "reddit"].includes(source.sourceType))
    .map((source) => {
      const status = credibilityStatus(sourceCredibilityInput(source), settings);
      const verdict = current.get(source.id) ?? null;
      const line = verdict?.summary || source.snippet;
      if (!line) return null;
      return { source, status, line, followers: creatorFollowersOf(sourceCredibilityInput(source)) };
    })
    .filter(Boolean) as {
    source: PlaceSourceRecord;
    status: ReturnType<typeof credibilityStatus>;
    line: string;
    followers: number | null;
  }[];

  if (quotes.length === 0) return null;

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-gold">What creators say</h3>
      <ul className="space-y-2">
        {quotes.map(({ source, status, line, followers }) => {
          const handle = source.authorHandle ? `@${source.authorHandle.replace(/^@+/, "")}` : source.sourceType;
          return (
            <li key={source.id} className="text-sm leading-6">
              {source.url ? (
                <a href={source.url} target="_blank" rel="noreferrer" className="font-medium text-sea">
                  {handle}
                </a>
              ) : (
                <span className="font-medium">{handle}</span>
              )}
              {followers != null ? <span className="text-muted"> · {followers.toLocaleString()} followers</span> : null}
              {status === "unverified" ? <span className="text-muted"> · unverified</span> : null}
              {status === "below_threshold" ? <span className="text-muted"> · below threshold</span> : null}
              <span className="text-ink"> — {line}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function formatChecked(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "recently";
  return date.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}
