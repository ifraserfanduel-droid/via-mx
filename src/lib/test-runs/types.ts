export const SOCIAL_TEST_PLATFORMS = ["tiktok", "instagram", "youtube", "x", "reddit"] as const;
export type SocialTestPlatform = (typeof SOCIAL_TEST_PLATFORMS)[number];

export const DEFAULT_TEST_AREA = "Roma Norte & Condesa, Mexico City";

export interface SocialTestSource {
  platform: SocialTestPlatform;
  url: string;
  creatorHandle: string | null;
  followerCount: number | null;
  postViews: number | null;
  postLikes: number | null;
  quote: string | null;
}

export interface SocialTestPlace {
  id: string;
  testRunId: string;
  name: string;
  creatorSays: string | null;
  sources: SocialTestSource[];
  createdAt: string;
}

export interface SocialTestRun {
  id: string;
  userId: string;
  label: string;
  areaQuery: string;
  aiName: string;
  status: "active" | "cleared";
  createdAt: string;
}

export interface SocialTestRunSummary {
  placeCount: number;
  placesWithAudienceData: number;
  platforms: Record<string, number>;
}

export interface SocialTestRunDetail extends SocialTestRun {
  places: SocialTestPlace[];
  summary: SocialTestRunSummary;
}

export interface SaveTestPlaceInput {
  testRunId: string;
  name: string;
  creatorSays?: string | null;
  sources: Array<{
    platform: SocialTestPlatform;
    url: string;
    creatorHandle?: string | null;
    followerCount?: number | null;
    postViews?: number | null;
    postLikes?: number | null;
    quote?: string | null;
  }>;
}
