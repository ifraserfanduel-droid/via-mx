import { randomUUID } from "node:crypto";

import { DomainError } from "@/lib/domain/errors";
import type { AtlasRepository } from "@/lib/domain/repository";
import type { PlaceSourceRecord } from "@/lib/domain/types";
import { placeRankingSignals } from "@/lib/verdicts/present";
import type { SourceVerdictRecord, VerdictDraft } from "@/lib/verdicts/types";

const STALE_DAYS_DEFAULT = 90;

export async function addSourceVerdict(
  repo: AtlasRepository,
  userId: string,
  draft: VerdictDraft,
  aiClientName: string | null,
): Promise<{
  verdict: SourceVerdictRecord;
  badge: string | null;
  verdictScore: number;
}> {
  const source = await repo.getSource(draft.sourceId);
  if (!source) throw new DomainError("NOT_FOUND", "Source not found.");
  const summary = draft.summary.trim().slice(0, 240);
  if (!summary) throw new DomainError("VALIDATION", "summary must be 1–240 characters.");
  const stamp = new Date().toISOString();
  const verdict: SourceVerdictRecord = {
    id: randomUUID(),
    mapId: source.mapId,
    placeId: source.placeId,
    sourceId: source.id,
    sentiment: draft.sentiment,
    summary,
    highlights: (draft.highlights ?? []).map((item) => item.trim().slice(0, 60)).filter(Boolean).slice(0, 5),
    warnings: (draft.warnings ?? []).map((item) => item.trim().slice(0, 60)).filter(Boolean).slice(0, 5),
    confidence: draft.confidence,
    evidence: draft.evidence?.length ? draft.evidence : ["none"],
    status: draft.status ?? "reviewed",
    googleRating: draft.googleRating ?? null,
    googleReviewCount: draft.googleReviewCount ?? null,
    checkedAt: stamp,
    checkedBy: userId,
    checkedVia: draft.checkedVia ?? "mcp",
    aiClientName: draft.aiClientName ?? aiClientName,
    createdAt: stamp,
  };
  await repo.insertVerdict(verdict);
  const map = await repo.getMapById(source.mapId);
  const placeSources = (await repo.sourcesForMap(source.mapId)).filter((item) => item.placeId === source.placeId);
  const placeVerdicts = (await repo.verdictsForMap(source.mapId)).filter((item) => item.placeId === source.placeId);
  const ranking = placeRankingSignals(placeSources, placeVerdicts, map?.planSettings);
  return { verdict, badge: ranking.sourceBadge, verdictScore: ranking.verdictScore };
}

export async function listSourcesNeedingReview(
  repo: AtlasRepository,
  mapId: string,
  options: {
    placeId?: string | null;
    include?: "missing" | "stale" | "all";
    staleDays?: number;
    limit?: number;
  } = {},
): Promise<
  {
    source: PlaceSourceRecord;
    placeName: string;
    rating: number | null;
    userRatingsTotal: number | null;
    currentVerdict: SourceVerdictRecord | null;
    ageDays: number | null;
  }[]
> {
  const include = options.include ?? "missing";
  const staleDays = options.staleDays ?? STALE_DAYS_DEFAULT;
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const [sources, places, verdicts] = await Promise.all([
    repo.sourcesForMap(mapId),
    repo.placesForMap(mapId),
    repo.verdictsForMap(mapId),
  ]);
  const placeById = new Map(places.map((place) => [place.id, place]));
  const current = new Map<string, SourceVerdictRecord>();
  for (const verdict of [...verdicts].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))) {
    if (!current.has(verdict.sourceId)) current.set(verdict.sourceId, verdict);
  }
  const now = Date.now();
  return sources
    .filter((source) => (options.placeId ? source.placeId === options.placeId : true))
    .map((source) => {
      const place = placeById.get(source.placeId);
      const verdict = current.get(source.id) ?? null;
      const ageDays = verdict ? (now - Date.parse(verdict.checkedAt)) / (24 * 60 * 60 * 1000) : null;
      return {
        source,
        placeName: place?.name ?? "Place",
        rating: place?.rating ?? null,
        userRatingsTotal: place?.userRatingsTotal ?? null,
        currentVerdict: verdict,
        ageDays,
      };
    })
    .filter((row) => {
      if (include === "all") return true;
      if (include === "missing") return !row.currentVerdict;
      return row.ageDays != null && row.ageDays >= staleDays;
    })
    .sort((a, b) => {
      if (!a.currentVerdict && b.currentVerdict) return -1;
      if (a.currentVerdict && !b.currentVerdict) return 1;
      const aAge = a.ageDays ?? Number.POSITIVE_INFINITY;
      const bAge = b.ageDays ?? Number.POSITIVE_INFINITY;
      return bAge - aAge;
    })
    .slice(0, limit);
}
