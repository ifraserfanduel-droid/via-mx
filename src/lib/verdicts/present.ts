import type { PlaceSourceRecord, PlanSettings } from "@/lib/domain/types";
import { credibilityWeight, sourceCredibilityInput } from "@/lib/credibility/filter";
import { scoreEngagement } from "@/lib/engagement/score";
import { badgeForSources } from "@/lib/sources/present";
import { collectWarnings, scoreVerdicts } from "@/lib/verdicts/score";
import type { ScoredVerdictInput, SourceVerdictRecord } from "@/lib/verdicts/types";

export function currentVerdictsBySource(
  verdicts: SourceVerdictRecord[],
): Map<string, SourceVerdictRecord> {
  const map = new Map<string, SourceVerdictRecord>();
  const sorted = [...verdicts].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt));
  for (const verdict of sorted) {
    if (!map.has(verdict.sourceId)) map.set(verdict.sourceId, verdict);
  }
  return map;
}

export function placeRankingSignals(
  sources: PlaceSourceRecord[],
  verdicts: SourceVerdictRecord[],
  settings: PlanSettings | null | undefined,
  now = Date.now(),
): {
  verdictScore: number;
  engagementScore: number;
  sourceBadge: string | null;
  verdictWarnings: string[];
  scored: ReturnType<typeof scoreVerdicts>;
} {
  const current = currentVerdictsBySource(verdicts);
  const inputs: ScoredVerdictInput[] = [];
  const currentList: SourceVerdictRecord[] = [];
  for (const source of sources) {
    const verdict = current.get(source.id);
    if (!verdict) continue;
    currentList.push(verdict);
    inputs.push({
      sourceType: source.sourceType,
      sentiment: verdict.sentiment,
      confidence: verdict.confidence,
      status: verdict.status,
      checkedAt: verdict.checkedAt,
      canonicalUrl: source.canonicalUrl,
      authorHandle: source.authorHandle,
      sourceId: source.id,
      credibilityWeight: credibilityWeight(sourceCredibilityInput(source), settings),
    });
  }
  const scored = scoreVerdicts(inputs, now);
  const warnings = collectWarnings(currentList);
  const verdictBadge = scored.badge;
  const fallback = badgeForSources(sources, settings);
  return {
    verdictScore: scored.v,
    engagementScore: scoreEngagement(sources, settings),
    sourceBadge: verdictBadge ?? fallback,
    verdictWarnings: warnings,
    scored,
  };
}
