import type { SourceType } from "@/lib/domain/types";
import type { ScoredVerdictInput, VerdictScoreBreakdown, VerdictSentiment } from "@/lib/verdicts/types";
import { badgeForVerdicts } from "@/lib/verdicts/badges";

/** Max planner points for the verdict term (a little more than one independent source at 5). */
export const VERDICT_WEIGHT = 6;

const SENTIMENT: Record<VerdictSentiment, number> = {
  positive: 1,
  mixed: 0,
  neutral: 0,
  negative: -1,
};

const CONFIDENCE: Record<string, number> = {
  high: 1,
  medium: 0.7,
  low: 0.4,
};

const PLATFORM_TRUST: Record<SourceType, number> = {
  blog: 1,
  youtube: 0.9,
  friend: 0.9,
  instagram: 0.8,
  tiktok: 0.8,
  x: 0.8,
  reddit: 0.8,
  ai_client: 0.6,
  google: 0,
};

const MS_DAY = 24 * 60 * 60 * 1000;

export function freshnessFactor(checkedAt: string, now = Date.now()): number {
  const age = now - Date.parse(checkedAt);
  if (!Number.isFinite(age) || age < 0) return 1;
  const days = age / MS_DAY;
  if (days <= 90) return 1;
  if (days <= 180) return 0.5;
  return 0;
}

function groupKey(input: ScoredVerdictInput): string {
  if (input.canonicalUrl) return input.canonicalUrl;
  if (input.authorHandle) return `${input.sourceType}:${input.authorHandle.toLowerCase()}`;
  return input.sourceId;
}

/**
 * Verdict term V for planner ranking.
 * Google sources are excluded (rating term already covers them).
 * Unreadable or stale (>180d) verdicts are skipped.
 * credibilityWeight folds in the credible-creators filter (0 / 0.35 / 1).
 */
export function scoreVerdicts(inputs: ScoredVerdictInput[], now = Date.now()): VerdictScoreBreakdown {
  const usable = inputs.filter((item) => {
    if (item.status !== "reviewed") return false;
    if (item.sourceType === "google") return false;
    if (item.credibilityWeight <= 0) return false;
    return freshnessFactor(item.checkedAt, now) > 0;
  });

  const byGroup = new Map<string, { sum: number; weight: number; items: ScoredVerdictInput[] }>();
  for (const item of usable) {
    const c = CONFIDENCE[item.confidence] ?? 0.4;
    const t = PLATFORM_TRUST[item.sourceType] ?? 0.6;
    const f = freshnessFactor(item.checkedAt, now);
    const w = c * t * f * item.credibilityWeight;
    if (w <= 0) continue;
    const key = groupKey(item);
    const prior = byGroup.get(key) ?? { sum: 0, weight: 0, items: [] };
    prior.sum += w * SENTIMENT[item.sentiment];
    prior.weight += w;
    prior.items.push(item);
    byGroup.set(key, prior);
  }

  let weightedSentiment = 0;
  let totalW = 0;
  const flat: ScoredVerdictInput[] = [];
  for (const group of byGroup.values()) {
    if (group.weight <= 0) continue;
    const s = group.sum / group.weight;
    weightedSentiment += s * group.weight;
    totalW += group.weight;
    flat.push(...group.items);
  }

  const s = totalW > 0 ? weightedSentiment / totalW : 0;
  const v = totalW > 0 ? VERDICT_WEIGHT * s * Math.min(1, totalW) : 0;
  return {
    s,
    w: totalW,
    v,
    warnings: [],
    badge: totalW > 0 ? badgeForVerdicts(s, flat) : null,
  };
}

export function collectWarnings(verdicts: { warnings: string[]; status: string }[]): string[] {
  const out: string[] = [];
  for (const verdict of verdicts) {
    if (verdict.status !== "reviewed") continue;
    for (const warning of verdict.warnings) {
      const text = warning.trim();
      if (text && !out.includes(text)) out.push(text);
    }
  }
  return out.slice(0, 8);
}
