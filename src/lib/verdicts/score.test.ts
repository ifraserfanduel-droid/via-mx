import assert from "node:assert/strict";
import test from "node:test";

import { scoreEngagement } from "@/lib/engagement/score";
import { badgeForVerdicts } from "@/lib/verdicts/badges";
import { scoreVerdicts, VERDICT_WEIGHT } from "@/lib/verdicts/score";
import type { ScoredVerdictInput } from "@/lib/verdicts/types";
import type { PlaceSourceRecord } from "@/lib/domain/types";

const now = Date.parse("2026-12-15T12:00:00.000Z");

test("ranking formula V = 6 × S × min(1, W) with platform trust and confidence", () => {
  // TikTok positive high: w=0.8; blog mixed medium: w=0.7 → S=0.8/1.5, V=6*S*1
  const a = scoreVerdicts(
    [
      input({ sourceType: "tiktok", sentiment: "positive", confidence: "high", sourceId: "a1", authorHandle: "t" }),
      input({ sourceType: "blog", sentiment: "mixed", confidence: "medium", sourceId: "a2", authorHandle: "b" }),
    ],
    now,
  );
  assert.ok(a.v > 3 && a.v < 5, `expected mid-positive V, got ${a.v}`);
  assert.equal(a.badge, "Loved on TikTok");

  const b = scoreVerdicts(
    [
      input({ sourceType: "instagram", sentiment: "positive", confidence: "high", sourceId: "b1", authorHandle: "i" }),
      input({ sourceType: "tiktok", sentiment: "negative", confidence: "medium", sourceId: "b2", authorHandle: "t" }),
    ],
    now,
  );
  assert.ok(b.v < a.v, "conflicting verdicts score below a strongly positive place");
  assert.equal(b.badge, "Mixed reviews");

  const c = scoreVerdicts(
    [input({ sourceType: "youtube", sentiment: "positive", confidence: "high", sourceId: "c1", authorHandle: "y" })],
    now,
  );
  // Single high-confidence YouTube: w=0.9, S=1, V=6*1*0.9=5.4
  assert.ok(Math.abs(c.v - VERDICT_WEIGHT * 0.9) < 0.01, `expected 5.4 got ${c.v}`);
  assert.equal(c.badge, "Loved on YouTube");
});

test("Google verdicts are excluded from V; unverified socials are down-weighted", () => {
  const googleOnly = scoreVerdicts(
    [input({ sourceType: "google", sentiment: "positive", confidence: "high", sourceId: "g" })],
    now,
  );
  assert.equal(googleOnly.v, 0);

  const unverified = scoreVerdicts(
    [input({ sourceType: "tiktok", sentiment: "positive", confidence: "high", sourceId: "u", credibilityWeight: 0.35 })],
    now,
  );
  const full = scoreVerdicts(
    [input({ sourceType: "tiktok", sentiment: "positive", confidence: "high", sourceId: "f", credibilityWeight: 1 })],
    now,
  );
  assert.ok(unverified.v < full.v);
  assert.ok(unverified.v > 0);
});

test("stale verdicts half after 90 days and drop after 180", () => {
  const fresh = scoreVerdicts(
    [input({ sourceType: "blog", sentiment: "positive", confidence: "high", sourceId: "1", checkedAt: "2026-11-01T00:00:00.000Z" })],
    now,
  );
  const half = scoreVerdicts(
    [input({ sourceType: "blog", sentiment: "positive", confidence: "high", sourceId: "2", checkedAt: "2026-08-01T00:00:00.000Z" })],
    now,
  );
  const gone = scoreVerdicts(
    [input({ sourceType: "blog", sentiment: "positive", confidence: "high", sourceId: "3", checkedAt: "2026-01-01T00:00:00.000Z" })],
    now,
  );
  assert.ok(half.v < fresh.v);
  assert.ok(Math.abs(half.v - fresh.v / 2) < 0.01);
  assert.equal(gone.v, 0);
});

test("badges: loved, mixed, poor, and fallthrough", () => {
  assert.equal(
    badgeForVerdicts(0.8, [
      input({ sourceType: "tiktok", sentiment: "positive", confidence: "high", sourceId: "1" }),
    ]),
    "Loved on TikTok",
  );
  assert.equal(
    badgeForVerdicts(0.1, [
      input({ sourceType: "tiktok", sentiment: "positive", confidence: "high", sourceId: "1" }),
      input({ sourceType: "instagram", sentiment: "negative", confidence: "high", sourceId: "2" }),
    ]),
    "Mixed reviews",
  );
  assert.equal(
    badgeForVerdicts(-0.5, [input({ sourceType: "blog", sentiment: "negative", confidence: "high", sourceId: "1" })]),
    "Poor reviews",
  );
  assert.equal(
    badgeForVerdicts(0.2, [input({ sourceType: "blog", sentiment: "positive", confidence: "low", sourceId: "1" })]),
    null,
  );
});

test("engagement term caps at 2 and uses median views", () => {
  const sources: PlaceSourceRecord[] = [
    engagement("tiktok", 1_000, 20_000),
    engagement("instagram", 10_000, 20_000),
    engagement("youtube", 100_000, 20_000),
  ];
  const e = scoreEngagement(sources, { credibleMinFollowers: 10_000, credibleMinViews: 50_000 });
  // median 10_000 → 2 * log10(10001)/6 ≈ 1.33
  assert.ok(Math.abs(e - 1.33) < 0.05, `expected ~1.33 got ${e}`);
  assert.equal(scoreEngagement([], {}), 0);
});

function input(partial: Partial<ScoredVerdictInput> & Pick<ScoredVerdictInput, "sourceType" | "sentiment" | "confidence" | "sourceId">): ScoredVerdictInput {
  return {
    status: "reviewed",
    checkedAt: "2026-12-01T00:00:00.000Z",
    canonicalUrl: null,
    authorHandle: null,
    credibilityWeight: 1,
    ...partial,
  };
}

function engagement(
  sourceType: PlaceSourceRecord["sourceType"],
  views: number,
  creatorFollowers: number,
): PlaceSourceRecord {
  return {
    id: `${sourceType}-${views}`,
    mapId: "m",
    placeId: "p",
    sourceType,
    url: `https://example.com/${views}`,
    canonicalUrl: `https://example.com/${views}`,
    externalId: null,
    authorName: null,
    authorHandle: "creator",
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
