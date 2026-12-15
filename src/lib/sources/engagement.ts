import type { PlaceSourceRecord } from "@/lib/domain/types";

export type SourceEngagement = Pick<
  PlaceSourceRecord,
  "views" | "likes" | "comments" | "shares" | "followers" | "creatorFollowers" | "metricsProvider" | "metricsCheckedAt"
>;

export function emptyEngagement(): SourceEngagement {
  return {
    views: null,
    likes: null,
    comments: null,
    shares: null,
    followers: null,
    creatorFollowers: null,
    metricsProvider: null,
    metricsCheckedAt: null,
  };
}
