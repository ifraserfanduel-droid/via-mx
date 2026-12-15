import assert from "node:assert/strict";
import test from "node:test";

import {
  credibilityStatus,
  credibilityWeight,
  isCredibleForRanking,
} from "@/lib/credibility/filter";
import { UNVERIFIED_CREDIBILITY_WEIGHT } from "@/lib/credibility/settings";
import { independentSourceCount } from "@/lib/sources/present";
import type { PlaceSourceRecord } from "@/lib/domain/types";

const settings = { credibleMinFollowers: 10_000, credibleMinViews: 50_000 };

test("credible when followers OR views meet the threshold", () => {
  assert.equal(
    credibilityStatus({ sourceType: "tiktok", creatorFollowers: 12_000, views: 100 }, settings),
    "credible",
  );
  assert.equal(
    credibilityStatus({ sourceType: "instagram", creatorFollowers: 500, views: 60_000 }, settings),
    "credible",
  );
  assert.equal(
    credibilityStatus({ sourceType: "youtube", creatorFollowers: 500, views: 100 }, settings),
    "below_threshold",
  );
});

test("unknown counts are unverified at 0.35 weight; below threshold is excluded", () => {
  assert.equal(credibilityStatus({ sourceType: "tiktok" }, settings), "unverified");
  assert.equal(credibilityWeight({ sourceType: "tiktok" }, settings), UNVERIFIED_CREDIBILITY_WEIGHT);
  assert.equal(credibilityWeight({ sourceType: "tiktok", creatorFollowers: 100 }, settings), 0);
  assert.equal(isCredibleForRanking({ sourceType: "tiktok" }, settings), false);
  assert.equal(isCredibleForRanking({ sourceType: "blog" }, settings), true);
  assert.equal(isCredibleForRanking({ sourceType: "google" }, settings), true);
});

test("independent source count ignores below-threshold creators when settings are passed", () => {
  const sources: PlaceSourceRecord[] = [
    row("1", "tiktok", "https://tiktok.com/1", "big", 20_000, null),
    row("2", "tiktok", "https://tiktok.com/2", "small", 100, null),
    row("3", "blog", "https://example.com/a", null, null, null),
  ];
  assert.equal(independentSourceCount(sources), 3);
  assert.equal(independentSourceCount(sources, settings), 2);
});

function row(
  id: string,
  sourceType: PlaceSourceRecord["sourceType"],
  url: string,
  handle: string | null,
  creatorFollowers: number | null,
  views: number | null,
): PlaceSourceRecord {
  return {
    id,
    mapId: "m",
    placeId: "p",
    sourceType,
    url,
    canonicalUrl: url,
    externalId: null,
    authorName: null,
    authorHandle: handle,
    title: null,
    snippet: null,
    publishedAt: null,
    capturedAt: "2026-12-15T00:00:00.000Z",
    addedBy: null,
    addedVia: "discovery",
    aiClientName: null,
    metadata: {},
    createdAt: "2026-12-15T00:00:00.000Z",
    views,
    likes: null,
    comments: null,
    shares: null,
    followers: null,
    creatorFollowers,
    metricsProvider: null,
    metricsCheckedAt: null,
  };
}
