import type { PlaceSourceRecord, SourceType } from "@/lib/domain/types";
import { credibilityWeight, sourceCredibilityInput } from "@/lib/credibility/filter";
import type { PlanSettings } from "@/lib/domain/types";

const SOCIAL: SourceType[] = ["tiktok", "instagram", "youtube"];

/** Cap: engagement stays smaller than one independent source (5) and the verdict term (6). */
export const ENGAGEMENT_WEIGHT = 2;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1]! + sorted[mid]!) / 2 : sorted[mid]!;
}

/**
 * Popularity term E = 2 × min(1, log10(1 + M) / 6),
 * where M is the median views (or likes) across TikTok / Instagram / YouTube sources
 * that pass the credible-creators filter. Below-threshold creators are excluded;
 * unverified counts are scaled by their credibility weight into the median sample
 * by repeating the metric at floor(weight×10) soft inclusion — practically we
 * multiply the metric by the weight so unverified posts pull the median down.
 */
export function scoreEngagement(
  sources: PlaceSourceRecord[],
  settings: PlanSettings | null | undefined,
): number {
  const metrics: number[] = [];
  for (const source of sources) {
    if (!SOCIAL.includes(source.sourceType)) continue;
    const weight = credibilityWeight(sourceCredibilityInput(source), settings);
    if (weight <= 0) continue;
    const raw =
      typeof source.views === "number" && source.views >= 0
        ? source.views
        : typeof source.likes === "number" && source.likes >= 0
          ? source.likes
          : null;
    if (raw == null) continue;
    metrics.push(raw * weight);
  }
  const m = median(metrics);
  if (m == null || m <= 0) return 0;
  return ENGAGEMENT_WEIGHT * Math.min(1, Math.log10(1 + m) / 6);
}
