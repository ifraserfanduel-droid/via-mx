import type { PlanSettings } from "@/lib/domain/types";

/** Default: 10,000 followers OR 50,000 views. */
export const DEFAULT_CREDIBLE_MIN_FOLLOWERS = 10_000;
export const DEFAULT_CREDIBLE_MIN_VIEWS = 50_000;

/**
 * Weight applied to unverified social mentions (unknown follower and view counts)
 * for verdict scoring, engagement, and badges. Credible creators use 1.0.
 * Chosen so one unverified post cannot outweigh a medium-confidence verified one
 * (0.35 × high confidence ≈ 0.35 vs medium verified ≈ 0.7).
 */
export const UNVERIFIED_CREDIBILITY_WEIGHT = 0.35;

export interface CredibleCreatorSettings {
  minFollowers: number;
  minViews: number;
}

export function credibleCreatorSettings(settings: PlanSettings | null | undefined): CredibleCreatorSettings {
  const minFollowers =
    typeof settings?.credibleMinFollowers === "number" && Number.isFinite(settings.credibleMinFollowers)
      ? Math.max(0, Math.floor(settings.credibleMinFollowers))
      : DEFAULT_CREDIBLE_MIN_FOLLOWERS;
  const minViews =
    typeof settings?.credibleMinViews === "number" && Number.isFinite(settings.credibleMinViews)
      ? Math.max(0, Math.floor(settings.credibleMinViews))
      : DEFAULT_CREDIBLE_MIN_VIEWS;
  return { minFollowers, minViews };
}
