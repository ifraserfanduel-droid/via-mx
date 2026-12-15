import type { SupabaseClient } from "@supabase/supabase-js";

import { DomainError } from "@/lib/domain/errors";
import type { AtlasRepository } from "@/lib/domain/repository";
import type {
  NoteSourceLink,
  PlaceNoteRecord,
  PlaceSourceRecord,
  PlanProposalRecord,
  PlanProposalResult,
  ProposalKind,
  ProposalStatus,
  RouteLegRecord,
  SourceType,
  SourceVia,
} from "@/lib/domain/types";
import type {
  DiscoveryCandidateRecord,
  DiscoveryCandidateStatus,
  DiscoveryMentionRecord,
  DiscoveryPlatform,
  DiscoveryRunRecord,
  DiscoveryRunStatus,
  DiscoveryTrigger,
  MatchConfidence,
} from "@/lib/discovery/types";
import type {
  SourceVerdictRecord,
  VerdictConfidence,
  VerdictEvidence,
  VerdictSentiment,
  VerdictStatus,
} from "@/lib/verdicts/types";

type Row = Record<string, unknown>;

function fail(error: { message: string } | null): void {
  if (error) throw new DomainError("DATABASE", error.message);
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

const SOURCE_TYPES: SourceType[] = ["google", "x", "reddit", "instagram", "tiktok", "youtube", "blog", "friend", "ai_client"];
const VIAS: SourceVia[] = ["app", "paste_link", "mcp", "discovery", "import"];

function sourceFromRow(row: Row): PlaceSourceRecord {
  const type = text(row.source_type);
  const via = text(row.added_via);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    placeId: String(row.place_id),
    sourceType: SOURCE_TYPES.includes(type as SourceType) ? (type as SourceType) : "blog",
    url: text(row.url),
    canonicalUrl: text(row.canonical_url),
    externalId: text(row.external_id),
    authorName: text(row.author_name),
    authorHandle: text(row.author_handle),
    title: text(row.title),
    snippet: text(row.snippet),
    publishedAt: text(row.published_at),
    capturedAt: String(row.captured_at ?? row.created_at),
    addedBy: text(row.added_by),
    addedVia: VIAS.includes(via as SourceVia) ? (via as SourceVia) : "app",
    aiClientName: text(row.ai_client_name),
    metadata: row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? (row.metadata as Record<string, unknown>) : {},
    createdAt: String(row.created_at),
    views: num(row.views),
    likes: num(row.likes),
    comments: num(row.comments),
    shares: num(row.shares),
    followers: num(row.followers),
    creatorFollowers: num(row.creator_followers),
    metricsProvider: text(row.metrics_provider),
    metricsCheckedAt: text(row.metrics_checked_at),
  };
}

function verdictFromRow(row: Row): SourceVerdictRecord {
  const sentiment = text(row.sentiment) as VerdictSentiment;
  const confidence = text(row.confidence) as VerdictConfidence;
  const status = text(row.status) as VerdictStatus;
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    placeId: String(row.place_id),
    sourceId: String(row.source_id),
    sentiment: ["positive", "mixed", "neutral", "negative"].includes(sentiment) ? sentiment : "neutral",
    summary: String(row.summary ?? ""),
    highlights: strings(row.highlights),
    warnings: strings(row.warnings),
    confidence: ["high", "medium", "low"].includes(confidence) ? confidence : "low",
    evidence: strings(row.evidence) as VerdictEvidence[],
    status: status === "unreadable" ? "unreadable" : "reviewed",
    googleRating: num(row.google_rating),
    googleReviewCount: num(row.google_review_count),
    checkedAt: String(row.checked_at),
    checkedBy: text(row.checked_by),
    checkedVia: row.checked_via === "app" ? "app" : "mcp",
    aiClientName: text(row.ai_client_name),
    createdAt: String(row.created_at),
  };
}

function discoveryRunFromRow(row: Row): DiscoveryRunRecord {
  const status = text(row.status) as DiscoveryRunStatus;
  const trigger = text(row.trigger) as DiscoveryTrigger;
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    requestedBy: text(row.requested_by),
    trigger: ["manual", "scheduled", "mcp"].includes(trigger) ? trigger : "manual",
    areaQuery: String(row.area_query ?? ""),
    areaLat: num(row.area_lat),
    areaLng: num(row.area_lng),
    radiusM: num(row.radius_m),
    categories: strings(row.categories),
    providers: strings(row.providers),
    status: ["queued", "running", "awaiting_review", "done", "failed", "cancelled"].includes(status) ? status : "queued",
    maxCandidates: num(row.max_candidates) ?? 200,
    budgetUsd: num(row.budget_usd),
    spendUsd: num(row.spend_usd) ?? 0,
    stats: row.stats && typeof row.stats === "object" && !Array.isArray(row.stats) ? (row.stats as Record<string, unknown>) : {},
    error: text(row.error),
    createdAt: String(row.created_at),
    startedAt: text(row.started_at),
    finishedAt: text(row.finished_at),
  };
}

function discoveryCandidateFromRow(row: Row): DiscoveryCandidateRecord {
  const status = text(row.status) as DiscoveryCandidateStatus;
  const confidence = text(row.match_confidence) as MatchConfidence | null;
  return {
    id: String(row.id),
    runId: String(row.run_id),
    mapId: String(row.map_id),
    googlePlaceId: text(row.google_place_id),
    name: String(row.name ?? ""),
    address: text(row.address),
    lat: num(row.lat),
    lng: num(row.lng),
    rating: num(row.rating),
    userRatingsTotal: num(row.user_ratings_total),
    foundVia: strings(row.found_via),
    mentionCount: num(row.mention_count) ?? 0,
    matchConfidence: confidence && ["high", "medium", "low"].includes(confidence) ? confidence : null,
    status: ["suggested", "accepted", "dismissed", "duplicate", "unmatched"].includes(status) ? status : "suggested",
    placeId: text(row.place_id),
    createdAt: String(row.created_at),
    decidedAt: text(row.decided_at),
  };
}

function discoveryMentionFromRow(row: Row): DiscoveryMentionRecord {
  const platform = text(row.platform) as DiscoveryPlatform;
  return {
    id: String(row.id),
    runId: String(row.run_id),
    candidateId: text(row.candidate_id),
    mapId: String(row.map_id),
    platform: ["tiktok", "instagram", "youtube", "google", "blog", "reddit"].includes(platform ?? "")
      ? platform
      : "blog",
    provider: String(row.provider ?? "ai_search"),
    url: String(row.url ?? ""),
    canonicalUrl: text(row.canonical_url),
    externalId: text(row.external_id),
    authorHandle: text(row.author_handle),
    caption: text(row.caption),
    summary: text(row.summary),
    postedAt: text(row.posted_at),
    locationTag: text(row.location_tag),
    views: num(row.views),
    likes: num(row.likes),
    comments: num(row.comments),
    shares: num(row.shares),
    followers: num(row.followers),
    creatorFollowers: num(row.creator_followers),
    metricsCheckedAt: text(row.metrics_checked_at),
    createdAt: String(row.created_at),
  };
}

function noteFromRow(row: Row): PlaceNoteRecord {
  return {
    id: String(row.id),
    placeId: String(row.place_id),
    kind: row.kind === "research" ? "research" : "personal",
    body: String(row.body ?? ""),
    addedBy: text(row.added_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
  };
}

function legFromRow(row: Row): RouteLegRecord {
  const mode = text(row.travel_mode);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    originKey: String(row.origin_key),
    destKey: String(row.dest_key),
    travelMode: mode === "driving" || mode === "transit" || mode === "cycling" ? mode : "walking",
    durationS: typeof row.duration_s === "number" ? row.duration_s : 0,
    distanceM: typeof row.distance_m === "number" ? row.distance_m : 0,
    polyline: text(row.polyline),
    source: row.source === "estimate" ? "estimate" : "google",
    fetchedAt: String(row.fetched_at),
  };
}

export function supabasePlanStore(client: SupabaseClient): Pick<
  AtlasRepository,
  | "sourcesForMap"
  | "getSource"
  | "insertSource"
  | "patchSource"
  | "deleteSource"
  | "notesForMap"
  | "insertNote"
  | "patchNote"
  | "noteLinksForMap"
  | "linkNoteSource"
  | "verdictsForMap"
  | "insertVerdict"
  | "discoveryRunsForMap"
  | "getDiscoveryRun"
  | "insertDiscoveryRun"
  | "patchDiscoveryRun"
  | "discoveryCandidatesForRun"
  | "insertDiscoveryCandidate"
  | "patchDiscoveryCandidate"
  | "discoveryMentionsForRun"
  | "insertDiscoveryMention"
  | "legsForMap"
  | "upsertLeg"
  | "pendingProposal"
  | "getProposal"
  | "insertProposal"
  | "updateProposal"
  | "recentProposalCount"
> {
  return {
    async sourcesForMap(mapId) {
      const { data, error } = await client.from("place_sources").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(sourceFromRow);
    },
    async getSource(sourceId) {
      const { data, error } = await client.from("place_sources").select("*").eq("id", sourceId).maybeSingle();
      fail(error);
      return data ? sourceFromRow(data as Row) : null;
    },
    async insertSource(source) {
      const { error } = await client.from("place_sources").insert({
        id: source.id,
        map_id: source.mapId,
        place_id: source.placeId,
        source_type: source.sourceType,
        url: source.url,
        canonical_url: source.canonicalUrl,
        external_id: source.externalId,
        author_name: source.authorName,
        author_handle: source.authorHandle,
        title: source.title,
        snippet: source.snippet,
        published_at: source.publishedAt,
        captured_at: source.capturedAt,
        added_by: source.addedBy,
        added_via: source.addedVia,
        ai_client_name: source.aiClientName,
        metadata: source.metadata ?? {},
        created_at: source.createdAt,
        views: source.views,
        likes: source.likes,
        comments: source.comments,
        shares: source.shares,
        followers: source.followers,
        creator_followers: source.creatorFollowers,
        metrics_provider: source.metricsProvider,
        metrics_checked_at: source.metricsCheckedAt,
      });
      if (error && /duplicate|unique/i.test(error.message)) return;
      fail(error);
    },
    async patchSource(sourceId, patch) {
      const row: Row = {};
      if ("views" in patch) row.views = patch.views ?? null;
      if ("likes" in patch) row.likes = patch.likes ?? null;
      if ("comments" in patch) row.comments = patch.comments ?? null;
      if ("shares" in patch) row.shares = patch.shares ?? null;
      if ("followers" in patch) row.followers = patch.followers ?? null;
      if ("creatorFollowers" in patch) row.creator_followers = patch.creatorFollowers ?? null;
      if ("metricsProvider" in patch) row.metrics_provider = patch.metricsProvider ?? null;
      if ("metricsCheckedAt" in patch) row.metrics_checked_at = patch.metricsCheckedAt ?? null;
      const { data, error } = await client.from("place_sources").update(row).eq("id", sourceId).select("*").maybeSingle();
      fail(error);
      return data ? sourceFromRow(data as Row) : null;
    },
    async deleteSource(sourceId) {
      const { data, error } = await client.from("place_sources").delete().eq("id", sourceId).select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async verdictsForMap(mapId) {
      const { data, error } = await client.from("source_verdicts").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(verdictFromRow);
    },
    async insertVerdict(verdict) {
      const { error } = await client.from("source_verdicts").insert({
        id: verdict.id,
        map_id: verdict.mapId,
        place_id: verdict.placeId,
        source_id: verdict.sourceId,
        sentiment: verdict.sentiment,
        summary: verdict.summary,
        highlights: verdict.highlights,
        warnings: verdict.warnings,
        confidence: verdict.confidence,
        evidence: verdict.evidence,
        status: verdict.status,
        google_rating: verdict.googleRating,
        google_review_count: verdict.googleReviewCount,
        checked_at: verdict.checkedAt,
        checked_by: verdict.checkedBy,
        checked_via: verdict.checkedVia,
        ai_client_name: verdict.aiClientName,
        created_at: verdict.createdAt,
      });
      fail(error);
    },
    async discoveryRunsForMap(mapId) {
      const { data, error } = await client.from("discovery_runs").select("*").eq("map_id", mapId).order("created_at", { ascending: false });
      fail(error);
      return ((data ?? []) as Row[]).map(discoveryRunFromRow);
    },
    async getDiscoveryRun(runId) {
      const { data, error } = await client.from("discovery_runs").select("*").eq("id", runId).maybeSingle();
      fail(error);
      return data ? discoveryRunFromRow(data as Row) : null;
    },
    async insertDiscoveryRun(run) {
      const { error } = await client.from("discovery_runs").insert({
        id: run.id,
        map_id: run.mapId,
        requested_by: run.requestedBy,
        trigger: run.trigger,
        area_query: run.areaQuery,
        area_lat: run.areaLat,
        area_lng: run.areaLng,
        radius_m: run.radiusM,
        categories: run.categories,
        providers: run.providers,
        status: run.status,
        max_candidates: run.maxCandidates,
        budget_usd: run.budgetUsd,
        spend_usd: run.spendUsd,
        stats: run.stats,
        error: run.error,
        created_at: run.createdAt,
        started_at: run.startedAt,
        finished_at: run.finishedAt,
      });
      fail(error);
    },
    async patchDiscoveryRun(runId, patch) {
      const row: Row = {};
      if (patch.status) row.status = patch.status;
      if (patch.spendUsd != null) row.spend_usd = patch.spendUsd;
      if (patch.stats) row.stats = patch.stats;
      if ("error" in patch) row.error = patch.error ?? null;
      if ("startedAt" in patch) row.started_at = patch.startedAt ?? null;
      if ("finishedAt" in patch) row.finished_at = patch.finishedAt ?? null;
      if (patch.providers) row.providers = patch.providers;
      const { data, error } = await client.from("discovery_runs").update(row).eq("id", runId).select("*").maybeSingle();
      fail(error);
      return data ? discoveryRunFromRow(data as Row) : null;
    },
    async discoveryCandidatesForRun(runId) {
      const { data, error } = await client.from("discovery_candidates").select("*").eq("run_id", runId);
      fail(error);
      return ((data ?? []) as Row[]).map(discoveryCandidateFromRow);
    },
    async insertDiscoveryCandidate(candidate) {
      const { error } = await client.from("discovery_candidates").insert({
        id: candidate.id,
        run_id: candidate.runId,
        map_id: candidate.mapId,
        google_place_id: candidate.googlePlaceId,
        name: candidate.name,
        address: candidate.address,
        lat: candidate.lat,
        lng: candidate.lng,
        rating: candidate.rating,
        user_ratings_total: candidate.userRatingsTotal,
        found_via: candidate.foundVia,
        mention_count: candidate.mentionCount,
        match_confidence: candidate.matchConfidence,
        status: candidate.status,
        place_id: candidate.placeId,
        created_at: candidate.createdAt,
        decided_at: candidate.decidedAt,
      });
      if (error && /duplicate|unique/i.test(error.message)) return;
      fail(error);
    },
    async patchDiscoveryCandidate(candidateId, patch) {
      const row: Row = {};
      if (patch.status) row.status = patch.status;
      if ("placeId" in patch) row.place_id = patch.placeId ?? null;
      if ("decidedAt" in patch) row.decided_at = patch.decidedAt ?? null;
      if (patch.mentionCount != null) row.mention_count = patch.mentionCount;
      if (patch.foundVia) row.found_via = patch.foundVia;
      if ("googlePlaceId" in patch) row.google_place_id = patch.googlePlaceId ?? null;
      if ("matchConfidence" in patch) row.match_confidence = patch.matchConfidence ?? null;
      if ("rating" in patch) row.rating = patch.rating ?? null;
      if ("userRatingsTotal" in patch) row.user_ratings_total = patch.userRatingsTotal ?? null;
      if ("address" in patch) row.address = patch.address ?? null;
      if ("lat" in patch) row.lat = patch.lat ?? null;
      if ("lng" in patch) row.lng = patch.lng ?? null;
      const { data, error } = await client.from("discovery_candidates").update(row).eq("id", candidateId).select("*").maybeSingle();
      fail(error);
      return data ? discoveryCandidateFromRow(data as Row) : null;
    },
    async discoveryMentionsForRun(runId) {
      const { data, error } = await client.from("discovery_mentions").select("*").eq("run_id", runId);
      fail(error);
      return ((data ?? []) as Row[]).map(discoveryMentionFromRow);
    },
    async insertDiscoveryMention(mention) {
      const { error } = await client.from("discovery_mentions").insert({
        id: mention.id,
        run_id: mention.runId,
        candidate_id: mention.candidateId,
        map_id: mention.mapId,
        platform: mention.platform,
        provider: mention.provider,
        url: mention.url,
        canonical_url: mention.canonicalUrl,
        external_id: mention.externalId,
        author_handle: mention.authorHandle,
        caption: mention.caption,
        summary: mention.summary,
        posted_at: mention.postedAt,
        location_tag: mention.locationTag,
        views: mention.views,
        likes: mention.likes,
        comments: mention.comments,
        shares: mention.shares,
        followers: mention.followers,
        creator_followers: mention.creatorFollowers,
        metrics_checked_at: mention.metricsCheckedAt,
        created_at: mention.createdAt,
      });
      if (error && /duplicate|unique/i.test(error.message)) return;
      fail(error);
    },
    async notesForMap(mapId) {
      const places = await client.from("places").select("id").eq("map_id", mapId);
      fail(places.error);
      const ids = ((places.data ?? []) as Row[]).map((row) => String(row.id));
      if (ids.length === 0) return [];
      const { data, error } = await client.from("place_notes").select("*").in("place_id", ids);
      fail(error);
      return ((data ?? []) as Row[]).map(noteFromRow);
    },
    async insertNote(note) {
      const { error } = await client.from("place_notes").insert({
        id: note.id,
        place_id: note.placeId,
        kind: note.kind,
        body: note.body,
        added_by: note.addedBy,
        created_at: note.createdAt,
        updated_at: note.updatedAt,
      });
      fail(error);
    },
    async patchNote(noteId, patch) {
      const row: Row = {};
      if (patch.body != null) row.body = patch.body;
      if (patch.updatedAt) row.updated_at = patch.updatedAt;
      const { data, error } = await client.from("place_notes").update(row).eq("id", noteId).select("*").maybeSingle();
      fail(error);
      return data ? noteFromRow(data as Row) : null;
    },
    async noteLinksForMap(mapId) {
      const notes = await this.notesForMap(mapId);
      const ids = notes.map((note) => note.id);
      if (ids.length === 0) return [];
      const { data, error } = await client.from("note_sources").select("*").in("note_id", ids);
      fail(error);
      return ((data ?? []) as Row[]).map((row) => ({ noteId: String(row.note_id), sourceId: String(row.source_id) }));
    },
    async linkNoteSource(link: NoteSourceLink) {
      const { error } = await client.from("note_sources").insert({ note_id: link.noteId, source_id: link.sourceId });
      if (error && /duplicate|unique/i.test(error.message)) return;
      fail(error);
    },
    async legsForMap(mapId) {
      const { data, error } = await client.from("route_legs").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(legFromRow);
    },
    async upsertLeg(leg) {
      const { error } = await client.from("route_legs").upsert(
        {
          id: leg.id,
          map_id: leg.mapId,
          origin_key: leg.originKey,
          dest_key: leg.destKey,
          travel_mode: leg.travelMode,
          duration_s: leg.durationS,
          distance_m: leg.distanceM,
          polyline: leg.polyline,
          source: leg.source,
          fetched_at: leg.fetchedAt,
        },
        { onConflict: "map_id,origin_key,dest_key,travel_mode" },
      );
      fail(error);
    },
    async pendingProposal(mapId) {
      const { data, error } = await client
        .from("plan_proposals")
        .select("*")
        .eq("map_id", mapId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      fail(error);
      return data ? proposalFromRow(data as Row) : null;
    },
    async getProposal(proposalId) {
      const { data, error } = await client.from("plan_proposals").select("*").eq("id", proposalId).maybeSingle();
      fail(error);
      return data ? proposalFromRow(data as Row) : null;
    },
    async insertProposal(proposal) {
      const { error } = await client.from("plan_proposals").insert(proposalToRow(proposal));
      fail(error);
    },
    async updateProposal(proposalId, patch) {
      const row: Row = {};
      if (patch.status) row.status = patch.status;
      if (patch.decidedAt) row.decided_at = patch.decidedAt;
      if (patch.result) row.result = patch.result;
      const { error } = await client.from("plan_proposals").update(row).eq("id", proposalId);
      fail(error);
    },
    async recentProposalCount(userId, sinceIso) {
      const { count, error } = await client
        .from("plan_proposals")
        .select("id", { count: "exact", head: true })
        .eq("created_by", userId)
        .gte("created_at", sinceIso);
      fail(error);
      return count ?? 0;
    },
  };
}

const KINDS: ProposalKind[] = ["generate", "regenerate", "swap"];
const STATUSES: ProposalStatus[] = ["pending", "accepted", "discarded", "failed"];

function proposalFromRow(row: Row): PlanProposalRecord {
  const kind = text(row.kind);
  const status = text(row.status);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    createdBy: String(row.created_by),
    kind: KINDS.includes(kind as ProposalKind) ? (kind as ProposalKind) : "generate",
    status: STATUSES.includes(status as ProposalStatus) ? (status as ProposalStatus) : "pending",
    input: row.input && typeof row.input === "object" ? (row.input as Record<string, unknown>) : {},
    result: (row.result ?? { summary: "", notices: [], days: [], unplaced: [], swap: null }) as PlanProposalResult,
    model: text(row.model),
    createdAt: String(row.created_at),
    decidedAt: text(row.decided_at),
  };
}

function proposalToRow(proposal: PlanProposalRecord): Row {
  return {
    id: proposal.id,
    map_id: proposal.mapId,
    created_by: proposal.createdBy,
    kind: proposal.kind,
    status: proposal.status,
    input: proposal.input,
    result: proposal.result,
    model: proposal.model,
    created_at: proposal.createdAt,
    decided_at: proposal.decidedAt,
  };
}
