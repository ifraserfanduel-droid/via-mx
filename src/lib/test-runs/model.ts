import { DomainError } from "@/lib/domain/errors";
import {
  DEFAULT_TEST_AREA,
  SOCIAL_TEST_PLATFORMS,
  type SaveTestPlaceInput,
  type SocialTestPlace,
  type SocialTestPlatform,
  type SocialTestRun,
  type SocialTestRunDetail,
  type SocialTestRunSummary,
  type SocialTestSource,
} from "@/lib/test-runs/types";

export function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function isSocialTestPlatform(value: unknown): value is SocialTestPlatform {
  return typeof value === "string" && (SOCIAL_TEST_PLATFORMS as readonly string[]).includes(value);
}

function optionalCount(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new DomainError("INVALID", "Follower, view, and like counts must be non-negative numbers, or omitted when unknown.");
  }
  return Math.floor(value);
}

export function parseTestSources(raw: SaveTestPlaceInput["sources"]): SocialTestSource[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new DomainError("INVALID", "Add at least one social post you actually opened.");
  }
  if (raw.length > 12) throw new DomainError("INVALID", "Keep at most 12 sources per place.");
  return raw.map((item, index) => {
    if (!isSocialTestPlatform(item.platform)) {
      throw new DomainError("INVALID", `Source ${index + 1}: platform must be tiktok, instagram, youtube, x, or reddit.`);
    }
    const url = typeof item.url === "string" ? item.url.trim() : "";
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new DomainError("INVALID", `Source ${index + 1}: paste a full https link to the post you opened.`);
    }
    if (parsed.protocol !== "https:") {
      throw new DomainError("INVALID", `Source ${index + 1}: post links must start with https://.`);
    }
    const handle =
      typeof item.creatorHandle === "string" && item.creatorHandle.trim()
        ? clip(item.creatorHandle, 80)
        : null;
    const quote =
      typeof item.quote === "string" && item.quote.trim() ? clip(item.quote, 400) : null;
    return {
      platform: item.platform,
      url: parsed.toString().slice(0, 500),
      creatorHandle: handle,
      followerCount: optionalCount(item.followerCount),
      postViews: optionalCount(item.postViews),
      postLikes: optionalCount(item.postLikes),
      quote,
    };
  });
}

export function summarizePlaces(places: SocialTestPlace[]): SocialTestRunSummary {
  const platforms: Record<string, number> = {};
  let placesWithAudienceData = 0;
  for (const place of places) {
    let hasAudience = false;
    for (const source of place.sources) {
      platforms[source.platform] = (platforms[source.platform] ?? 0) + 1;
      if (source.followerCount != null || source.postViews != null || source.postLikes != null) {
        hasAudience = true;
      }
    }
    if (hasAudience) placesWithAudienceData += 1;
  }
  return {
    placeCount: places.length,
    placesWithAudienceData,
    platforms,
  };
}

export function sourcesFromJson(value: unknown): SocialTestSource[] {
  if (!Array.isArray(value)) return [];
  const out: SocialTestSource[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const platform = row.platform;
    const url = typeof row.url === "string" ? row.url : "";
    if (!isSocialTestPlatform(platform) || !url) continue;
    out.push({
      platform,
      url,
      creatorHandle:
        typeof row.creatorHandle === "string"
          ? row.creatorHandle
          : typeof row.creator_handle === "string"
            ? row.creator_handle
            : null,
      followerCount:
        typeof row.followerCount === "number"
          ? row.followerCount
          : typeof row.follower_count === "number"
            ? row.follower_count
            : null,
      postViews:
        typeof row.postViews === "number"
          ? row.postViews
          : typeof row.post_views === "number"
            ? row.post_views
            : null,
      postLikes:
        typeof row.postLikes === "number"
          ? row.postLikes
          : typeof row.post_likes === "number"
            ? row.post_likes
            : null,
      quote: typeof row.quote === "string" ? row.quote : null,
    });
  }
  return out;
}

export function buildNewTestRun(
  userId: string,
  input: { label?: string | null; areaQuery?: string | null; aiName: string },
  now = new Date().toISOString(),
): SocialTestRun {
  const aiName = clip(String(input.aiName ?? ""), 40);
  if (!aiName) throw new DomainError("INVALID", "Name the AI running this test (Claude, ChatGPT, …).");
  const areaQuery = clip(String(input.areaQuery ?? DEFAULT_TEST_AREA), 160) || DEFAULT_TEST_AREA;
  const label =
    clip(String(input.label ?? ""), 80) ||
    `Test · ${aiName} · ${areaQuery.length > 36 ? `${areaQuery.slice(0, 33)}…` : areaQuery}`;
  return {
    id: crypto.randomUUID(),
    userId,
    label,
    areaQuery,
    aiName,
    status: "active",
    createdAt: now,
  };
}

export function buildNewTestPlace(input: SaveTestPlaceInput, now = new Date().toISOString()): SocialTestPlace {
  const name = clip(String(input.name ?? ""), 160);
  if (!name) throw new DomainError("INVALID", "Give the place a name.");
  const creatorSays =
    typeof input.creatorSays === "string" && input.creatorSays.trim() ? clip(input.creatorSays, 500) : null;
  const sources = parseTestSources(input.sources);
  const testRunId = String(input.testRunId ?? "").trim();
  if (!testRunId) throw new DomainError("INVALID", "test_run_id is required.");
  return {
    id: crypto.randomUUID(),
    testRunId,
    name,
    creatorSays,
    sources,
    createdAt: now,
  };
}

/** In-memory store used by demo mode and unit tests for save/clear paths. */
export interface TestRunMemory {
  runs: SocialTestRun[];
  places: SocialTestPlace[];
}

export function memoryCreateRun(
  store: TestRunMemory,
  userId: string,
  input: { label?: string | null; areaQuery?: string | null; aiName: string },
): SocialTestRun {
  const run = buildNewTestRun(userId, input);
  store.runs.unshift(run);
  return run;
}

export function memorySavePlace(store: TestRunMemory, userId: string, input: SaveTestPlaceInput): SocialTestPlace {
  const place = buildNewTestPlace(input);
  const run = store.runs.find((item) => item.id === place.testRunId && item.userId === userId);
  if (!run) throw new DomainError("NOT_FOUND", "Test run not found.");
  if (run.status !== "active") throw new DomainError("INVALID", "That test run was cleared.");
  store.places.push(place);
  return place;
}

export function memoryClearRun(
  store: TestRunMemory,
  userId: string,
  runId: string,
): { cleared: true; deletedPlaces: number } {
  const run = store.runs.find((item) => item.id === runId && item.userId === userId);
  if (!run) throw new DomainError("NOT_FOUND", "Test run not found.");
  const before = store.places.length;
  store.places = store.places.filter((place) => place.testRunId !== runId);
  const deletedPlaces = before - store.places.length;
  store.runs = store.runs.filter((item) => item.id !== runId);
  return { cleared: true, deletedPlaces };
}

export function memoryGetDetail(store: TestRunMemory, userId: string, runId: string): SocialTestRunDetail | null {
  const run = store.runs.find((item) => item.id === runId && item.userId === userId) ?? null;
  if (!run) return null;
  const places = store.places
    .filter((place) => place.testRunId === runId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { ...run, places, summary: summarizePlaces(places) };
}

export function presentTestRun(detail: SocialTestRunDetail) {
  return {
    id: detail.id,
    label: detail.label,
    area_query: detail.areaQuery,
    ai_name: detail.aiName,
    status: detail.status,
    created_at: detail.createdAt,
    summary: {
      place_count: detail.summary.placeCount,
      places_with_audience_data: detail.summary.placesWithAudienceData,
      platforms: detail.summary.platforms,
    },
    places: detail.places.map((place) => ({
      id: place.id,
      name: place.name,
      creator_says: place.creatorSays,
      sources: place.sources.map((source) => ({
        platform: source.platform,
        url: source.url,
        creator_handle: source.creatorHandle,
        follower_count: source.followerCount,
        post_views: source.postViews,
        post_likes: source.postLikes,
        quote: source.quote,
      })),
      created_at: place.createdAt,
    })),
  };
}

export function presentTestRunList(runs: SocialTestRun[]) {
  return runs.map((run) => ({
    id: run.id,
    label: run.label,
    area_query: run.areaQuery,
    ai_name: run.aiName,
    status: run.status,
    created_at: run.createdAt,
  }));
}
