import type { SourceType } from "@/lib/domain/types";
import { sourceLabel } from "@/lib/sources/link";
import type { ScoredVerdictInput, VerdictSentiment } from "@/lib/verdicts/types";

const SOCIAL: SourceType[] = ["tiktok", "instagram", "youtube", "reddit", "x"];

function strongestPositivePlatform(items: ScoredVerdictInput[]): SourceType | null {
  const positive = items.filter((item) => item.sentiment === "positive");
  for (const type of SOCIAL) {
    if (positive.some((item) => item.sourceType === type)) return type;
  }
  return null;
}

function hasSentiment(items: ScoredVerdictInput[], sentiment: VerdictSentiment): boolean {
  return items.some((item) => item.sentiment === sentiment);
}

/**
 * Verdict badge for plan stops. Replaces the source badge when usable verdicts exist.
 * Falls back to null so the caller keeps today's source badge.
 */
export function badgeForVerdicts(s: number, items: ScoredVerdictInput[]): string | null {
  if (items.length === 0) return null;
  const mixed =
    (hasSentiment(items, "positive") && hasSentiment(items, "negative")) ||
    (hasSentiment(items, "mixed") && s > -0.25 && s < 0.5);

  if (s <= -0.25) return "Poor reviews";
  if (mixed && s > -0.25 && s < 0.5) return "Mixed reviews";
  if (s >= 0.5) {
    const platform = strongestPositivePlatform(items);
    if (platform) return `Loved on ${sourceLabel(platform)}`;
    return "Well reviewed";
  }
  // −0.25 < S < 0.5 and not mixed → keep today's badge
  return null;
}
