export type DiscoveryTrigger = "manual" | "scheduled" | "mcp";
export type DiscoveryRunStatus = "queued" | "running" | "awaiting_review" | "done" | "failed" | "cancelled";
export type DiscoveryCandidateStatus = "suggested" | "accepted" | "dismissed" | "duplicate" | "unmatched";
export type DiscoveryPlatform = "tiktok" | "instagram" | "youtube" | "google" | "blog" | "reddit";
export type MatchConfidence = "high" | "medium" | "low";

export interface DiscoveryRunRecord {
  id: string;
  mapId: string;
  requestedBy: string | null;
  trigger: DiscoveryTrigger;
  areaQuery: string;
  areaLat: number | null;
  areaLng: number | null;
  radiusM: number | null;
  categories: string[];
  providers: string[];
  status: DiscoveryRunStatus;
  maxCandidates: number;
  budgetUsd: number | null;
  spendUsd: number;
  stats: Record<string, unknown>;
  error: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface DiscoveryCandidateRecord {
  id: string;
  runId: string;
  mapId: string;
  googlePlaceId: string | null;
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  userRatingsTotal: number | null;
  foundVia: string[];
  mentionCount: number;
  matchConfidence: MatchConfidence | null;
  status: DiscoveryCandidateStatus;
  placeId: string | null;
  createdAt: string;
  decidedAt: string | null;
}

export interface DiscoveryMentionRecord {
  id: string;
  runId: string;
  candidateId: string | null;
  mapId: string;
  platform: DiscoveryPlatform;
  provider: string;
  url: string;
  canonicalUrl: string | null;
  externalId: string | null;
  authorHandle: string | null;
  caption: string | null;
  /** Short verdict of what the creator says about the place. */
  summary: string | null;
  postedAt: string | null;
  locationTag: string | null;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  followers: number | null;
  creatorFollowers: number | null;
  metricsCheckedAt: string | null;
  createdAt: string;
}
