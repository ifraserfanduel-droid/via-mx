import type { PlaceSourceRecord, SourceType } from "@/lib/domain/types";

import {
  UNVERIFIED_CREDIBILITY_WEIGHT,
  credibleCreatorSettings,
  type CredibleCreatorSettings,
} from "@/lib/credibility/settings";
import type { PlanSettings } from "@/lib/domain/types";

/** Platforms where creator follower / view thresholds apply. */
const SOCIAL_CREATOR_TYPES = new Set<SourceType>(["tiktok", "instagram", "youtube", "reddit", "x"]);

export type CredibilityStatus = "credible" | "unverified" | "below_threshold" | "not_applicable";

export interface CredibilityInput {
  sourceType: SourceType;
  creatorFollowers?: number | null;
  followers?: number | null;
  views?: number | null;
}

export function creatorFollowersOf(input: CredibilityInput): number | null {
  const value = input.creatorFollowers ?? input.followers;
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export function viewsOf(input: CredibilityInput): number | null {
  return typeof input.views === "number" && Number.isFinite(input.views) && input.views >= 0 ? input.views : null;
}

export function credibilityStatus(
  input: CredibilityInput,
  settings: CredibleCreatorSettings | PlanSettings | null | undefined,
): CredibilityStatus {
  if (!SOCIAL_CREATOR_TYPES.has(input.sourceType)) return "not_applicable";
  const thresholds =
    settings && "minFollowers" in settings
      ? (settings as CredibleCreatorSettings)
      : credibleCreatorSettings(settings as PlanSettings | null | undefined);
  const followers = creatorFollowersOf(input);
  const views = viewsOf(input);
  if (followers == null && views == null) return "unverified";
  if ((followers != null && followers >= thresholds.minFollowers) || (views != null && views >= thresholds.minViews)) {
    return "credible";
  }
  return "below_threshold";
}

/** True when the source should fully count for ranking / badges. */
export function isCredibleForRanking(
  input: CredibilityInput,
  settings: CredibleCreatorSettings | PlanSettings | null | undefined,
): boolean {
  const status = credibilityStatus(input, settings);
  return status === "credible" || status === "not_applicable";
}

/**
 * Multiplier for verdict and engagement weights.
 * - credible / not_applicable → 1
 * - unverified (unknown counts) → UNVERIFIED_CREDIBILITY_WEIGHT (0.35)
 * - below_threshold → 0 (excluded from ranking terms)
 */
export function credibilityWeight(
  input: CredibilityInput,
  settings: CredibleCreatorSettings | PlanSettings | null | undefined,
): number {
  const status = credibilityStatus(input, settings);
  if (status === "below_threshold") return 0;
  if (status === "unverified") return UNVERIFIED_CREDIBILITY_WEIGHT;
  return 1;
}

export function sourceCredibilityInput(source: PlaceSourceRecord): CredibilityInput {
  return {
    sourceType: source.sourceType,
    creatorFollowers: source.creatorFollowers,
    followers: source.followers,
    views: source.views,
  };
}
