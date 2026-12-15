import { randomUUID } from "node:crypto";

import { DomainError } from "@/lib/domain/errors";
import type { AtlasRepository } from "@/lib/domain/repository";
import type { PlaceRecord, SourceDraft } from "@/lib/domain/types";
import { addPlace } from "@/lib/domain/service";
import { listDiscoveryProviders } from "@/lib/discovery/providers";
import type {
  DiscoveryCandidateRecord,
  DiscoveryMentionRecord,
  DiscoveryPlatform,
  DiscoveryRunRecord,
  MatchConfidence,
} from "@/lib/discovery/types";
import { searchPlaces } from "@/lib/google/places";
import { attachSources } from "@/lib/sources/save";
import { canonicalSourceUrl } from "@/lib/sources/link";

export async function startAreaDiscovery(
  repo: AtlasRepository,
  userId: string,
  input: {
    mapId: string;
    areaQuery: string;
    areaLat?: number | null;
    areaLng?: number | null;
    radiusM?: number | null;
    categories?: string[];
    providers?: string[];
    maxCandidates?: number;
    budgetUsd?: number | null;
  },
): Promise<DiscoveryRunRecord> {
  const map = await repo.getMapById(input.mapId);
  if (!map) throw new DomainError("NOT_FOUND", "Map not found.");
  const areaQuery = input.areaQuery.trim().slice(0, 160);
  if (!areaQuery) throw new DomainError("VALIDATION", "area_query is required.");
  const stamp = new Date().toISOString();
  const enabled = listDiscoveryProviders().map((provider) => provider.id);
  const providers = input.providers?.length
    ? input.providers
    : ["ai_search", ...enabled];
  const run: DiscoveryRunRecord = {
    id: randomUUID(),
    mapId: input.mapId,
    requestedBy: userId,
    trigger: "mcp",
    areaQuery,
    areaLat: input.areaLat ?? map.centerLat,
    areaLng: input.areaLng ?? map.centerLng,
    radiusM: input.radiusM ?? 5000,
    categories: input.categories ?? [],
    providers,
    status: "awaiting_review",
    maxCandidates: Math.min(Math.max(input.maxCandidates ?? 200, 1), 1000),
    budgetUsd: input.budgetUsd ?? 10,
    spendUsd: 0,
    stats: {
      phase: "a_ai_search",
      note: "Connected AI should web-search TikTok, Instagram, YouTube, Google, blogs and Reddit for this area, match each mention to a Google Place (place_id), and call add_discovery_mention for each find.",
      scrapecreators_enabled: enabled.includes("scrapecreators"),
    },
    error: null,
    createdAt: stamp,
    startedAt: stamp,
    finishedAt: null,
  };
  await repo.insertDiscoveryRun(run);
  return run;
}

export async function addDiscoveryMention(
  repo: AtlasRepository,
  userId: string,
  input: {
    runId: string;
    url: string;
    platform: DiscoveryPlatform;
    authorHandle?: string | null;
    caption?: string | null;
    summary?: string | null;
    locationTag?: string | null;
    views?: number | null;
    likes?: number | null;
    comments?: number | null;
    shares?: number | null;
    followers?: number | null;
    creatorFollowers?: number | null;
    googlePlaceId?: string | null;
    placeName?: string | null;
    address?: string | null;
    lat?: number | null;
    lng?: number | null;
    rating?: number | null;
    userRatingsTotal?: number | null;
    matchConfidence?: MatchConfidence | null;
    candidateId?: string | null;
  },
): Promise<{ mention: DiscoveryMentionRecord; candidate: DiscoveryCandidateRecord | null }> {
  const run = await repo.getDiscoveryRun(input.runId);
  if (!run) throw new DomainError("NOT_FOUND", "Discovery run not found.");
  const url = input.url.trim();
  if (!/^https?:\/\//i.test(url)) throw new DomainError("VALIDATION", "url must be http(s).");
  const canonical = canonicalSourceUrl(url);
  const stamp = new Date().toISOString();

  let candidate: DiscoveryCandidateRecord | null = null;
  if (input.candidateId) {
    candidate = (await repo.discoveryCandidatesForRun(run.id)).find((item) => item.id === input.candidateId) ?? null;
  }

  const googlePlaceId = input.googlePlaceId?.trim() || null;
  const placeName = input.placeName?.trim() || input.locationTag?.trim() || null;

  if (!candidate && (googlePlaceId || placeName)) {
    const existing = (await repo.discoveryCandidatesForRun(run.id)).find(
      (item) =>
        (googlePlaceId && item.googlePlaceId === googlePlaceId) ||
        (placeName && item.name.toLowerCase() === placeName.toLowerCase()),
    );
    if (existing) {
      candidate = existing;
      await repo.patchDiscoveryCandidate(existing.id, {
        mentionCount: existing.mentionCount + 1,
        foundVia: [...new Set([...existing.foundVia, input.platform])],
        googlePlaceId: existing.googlePlaceId ?? googlePlaceId,
        matchConfidence: existing.matchConfidence ?? input.matchConfidence ?? null,
        rating: existing.rating ?? input.rating ?? null,
        userRatingsTotal: existing.userRatingsTotal ?? input.userRatingsTotal ?? null,
        address: existing.address ?? input.address ?? null,
        lat: existing.lat ?? input.lat ?? null,
        lng: existing.lng ?? input.lng ?? null,
      });
      candidate = { ...existing, mentionCount: existing.mentionCount + 1 };
    } else {
      const candidates = await repo.discoveryCandidatesForRun(run.id);
      if (candidates.length < run.maxCandidates) {
        candidate = {
          id: randomUUID(),
          runId: run.id,
          mapId: run.mapId,
          googlePlaceId,
          name: placeName || "Unknown place",
          address: input.address ?? null,
          lat: input.lat ?? null,
          lng: input.lng ?? null,
          rating: input.rating ?? null,
          userRatingsTotal: input.userRatingsTotal ?? null,
          foundVia: [input.platform],
          mentionCount: 1,
          matchConfidence: input.matchConfidence ?? (googlePlaceId ? "high" : "low"),
          status: googlePlaceId ? "suggested" : "unmatched",
          placeId: null,
          createdAt: stamp,
          decidedAt: null,
        };
        // If already on the map, mark duplicate and attach place_id.
        if (googlePlaceId) {
          const places = await repo.placesForMap(run.mapId);
          const prior = places.find((place) => place.googlePlaceId === googlePlaceId);
          if (prior) {
            candidate.status = "duplicate";
            candidate.placeId = prior.id;
          }
        }
        await repo.insertDiscoveryCandidate(candidate);
      }
    }
  }

  const mention: DiscoveryMentionRecord = {
    id: randomUUID(),
    runId: run.id,
    candidateId: candidate?.id ?? null,
    mapId: run.mapId,
    platform: input.platform,
    provider: "ai_search",
    url,
    canonicalUrl: canonical,
    externalId: null,
    authorHandle: input.authorHandle?.replace(/^@+/, "") || null,
    caption: input.caption?.slice(0, 500) || null,
    summary: input.summary?.trim().slice(0, 240) || null,
    postedAt: null,
    locationTag: input.locationTag ?? null,
    views: input.views ?? null,
    likes: input.likes ?? null,
    comments: input.comments ?? null,
    shares: input.shares ?? null,
    followers: input.followers ?? null,
    creatorFollowers: input.creatorFollowers ?? input.followers ?? null,
    metricsCheckedAt: stamp,
    createdAt: stamp,
  };
  await repo.insertDiscoveryMention(mention);
  void userId;
  return { mention, candidate };
}

export async function decideDiscoveryCandidates(
  repo: AtlasRepository,
  userId: string,
  input: {
    runId: string;
    acceptIds?: string[];
    dismissIds?: string[];
    listId?: string | null;
  },
): Promise<{ accepted: string[]; dismissed: string[]; places: PlaceRecord[] }> {
  const run = await repo.getDiscoveryRun(input.runId);
  if (!run) throw new DomainError("NOT_FOUND", "Discovery run not found.");
  const candidates = await repo.discoveryCandidatesForRun(run.id);
  const mentions = await repo.discoveryMentionsForRun(run.id);
  const lists = await repo.listsForMap(run.mapId);
  const listId = input.listId ?? lists[0]?.id;
  if (!listId) throw new DomainError("VALIDATION", "Create a list before accepting candidates.");

  const accepted: string[] = [];
  const dismissed: string[] = [];
  const places: PlaceRecord[] = [];
  const stamp = new Date().toISOString();

  for (const id of input.dismissIds ?? []) {
    const candidate = candidates.find((item) => item.id === id);
    if (!candidate) continue;
    await repo.patchDiscoveryCandidate(id, { status: "dismissed", decidedAt: stamp });
    dismissed.push(id);
  }

  for (const id of input.acceptIds ?? []) {
    const candidate = candidates.find((item) => item.id === id);
    if (!candidate) continue;
    const related = mentions.filter((mention) => mention.candidateId === candidate.id);
    const drafts = mentionDrafts(related);
    const fallbackDraft: SourceDraft = {
      type: "ai_client",
      title: "Area discovery",
      snippet: `Accepted from discovery: ${candidate.name}`,
      addedVia: "discovery",
      aiClientName: "discovery",
    };
    let place: PlaceRecord | null = candidate.placeId ? await repo.getPlace(candidate.placeId) : null;
    if (!place) {
      let googlePlaceId = candidate.googlePlaceId;
      let lat = candidate.lat;
      let lng = candidate.lng;
      let address = candidate.address;
      let rating = candidate.rating;
      let userRatingsTotal = candidate.userRatingsTotal;
      if ((lat == null || lng == null) && candidate.name) {
        try {
          const found = await searchPlaces({
            query: candidate.name,
            lat: run.areaLat ?? undefined,
            lng: run.areaLng ?? undefined,
            radiusMeters: run.radiusM ?? 5000,
            maxResults: 1,
          });
          const match = found.results[0];
          if (match) {
            googlePlaceId = googlePlaceId ?? match.googlePlaceId;
            lat = match.lat;
            lng = match.lng;
            address = address ?? match.address;
            rating = rating ?? match.rating;
            userRatingsTotal = userRatingsTotal ?? match.userRatingsTotal;
          }
        } catch {
          // Keep candidate coords if search fails.
        }
      }
      if (lat == null || lng == null) {
        throw new DomainError("VALIDATION", `Candidate ${candidate.name} needs coordinates or a Google match.`);
      }
      place = await addPlace(repo, userId, {
        listId,
        name: candidate.name,
        googlePlaceId: googlePlaceId ?? undefined,
        lat,
        lng,
        address: address ?? undefined,
        rating: rating ?? undefined,
        userRatingsTotal: userRatingsTotal ?? undefined,
        sources: drafts.length > 0 ? drafts : [fallbackDraft],
      });
    } else if (drafts.length > 0) {
      await attachSources(repo, place, drafts, userId);
    }
    await repo.patchDiscoveryCandidate(candidate.id, {
      status: "accepted",
      placeId: place.id,
      decidedAt: stamp,
      googlePlaceId: place.googlePlaceId,
      lat: place.lat,
      lng: place.lng,
      address: place.address,
      rating: place.rating,
      userRatingsTotal: place.userRatingsTotal,
    });
    accepted.push(candidate.id);
    places.push(place);
  }

  const remaining = (await repo.discoveryCandidatesForRun(run.id)).filter((item) => item.status === "suggested");
  await repo.patchDiscoveryRun(run.id, {
    status: remaining.length === 0 ? "done" : "awaiting_review",
    finishedAt: remaining.length === 0 ? stamp : null,
  });

  return { accepted, dismissed, places };
}

function mentionDrafts(mentions: DiscoveryMentionRecord[]): SourceDraft[] {
  return mentions.map((mention) => ({
    type:
      mention.platform === "google"
        ? "google"
        : mention.platform === "blog"
          ? "blog"
          : mention.platform === "reddit"
            ? "reddit"
            : mention.platform,
    url: mention.url,
    authorHandle: mention.authorHandle,
    title: mention.caption,
    snippet: mention.summary ?? mention.caption,
    addedVia: "discovery" as const,
    views: mention.views,
    likes: mention.likes,
    comments: mention.comments,
    shares: mention.shares,
    followers: mention.followers,
    creatorFollowers: mention.creatorFollowers,
  }));
}

export async function refreshSourceMetrics(
  repo: AtlasRepository,
  mapId: string,
  sourceIds?: string[],
): Promise<{ updated: number; note: string }> {
  const sources = await repo.sourcesForMap(mapId);
  const targets = sources.filter((source) =>
    sourceIds?.length ? sourceIds.includes(source.id) : ["tiktok", "instagram", "youtube"].includes(source.sourceType),
  );
  // Phase A: no paid refresh. Phase B ScrapeCreators would update here when enabled.
  const enabled = listDiscoveryProviders();
  return {
    updated: 0,
    note: enabled.length
      ? "ScrapeCreators key is set but Phase B refresh is stubbed (no paid calls)."
      : `No metrics refreshed for ${targets.length} social source(s). Set SCRAPECREATORS_API_KEY for Phase B, or pass views/likes via add_discovery_mention / patch.`,
  };
}
