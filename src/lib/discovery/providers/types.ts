import type { DiscoveryPlatform } from "@/lib/discovery/types";

/**
 * Phase B seam: paid social search providers implement this and write the same
 * discovery_candidates / discovery_mentions rows Phase A MCP tools use.
 * Phase A (AI web search) does not call providers; the connected AI searches
 * and records finds via add_discovery_mention.
 */
export interface DiscoverySearchQuery {
  areaQuery: string;
  areaLat?: number | null;
  areaLng?: number | null;
  radiusM?: number | null;
  categories?: string[];
  platforms?: DiscoveryPlatform[];
  maxResults?: number;
}

export interface DiscoveryProviderHit {
  platform: DiscoveryPlatform;
  url: string;
  authorHandle?: string | null;
  caption?: string | null;
  locationTag?: string | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  creatorFollowers?: number | null;
  postedAt?: string | null;
  externalId?: string | null;
}

export interface DiscoveryProvider {
  id: string;
  /** False when the API key is unset or the provider is disabled. */
  enabled: boolean;
  search(query: DiscoverySearchQuery): Promise<DiscoveryProviderHit[]>;
}
