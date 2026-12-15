import assert from "node:assert/strict";
import test from "node:test";

import { DomainError } from "@/lib/domain/errors";
import { canonicalSourceUrl, classifyLink, guessPlaceQuery } from "@/lib/sources/link";
import { MISSING_SOURCE_MESSAGE, resolveProvenance, samePlaceName } from "@/lib/sources/policy";
import { badgeForSources, independentSourceCount, notesForPlace } from "@/lib/sources/present";
import type { PlaceNoteRecord, PlaceSourceRecord } from "@/lib/domain/types";

test("canonical urls collapse tracking and www", () => {
  const left = canonicalSourceUrl("https://www.TikTok.com/video/1/?utm_source=share&igsh=abc");
  const right = canonicalSourceUrl("https://tiktok.com/video/1");
  assert.equal(left, right);
  assert.equal(canonicalSourceUrl("notaurl"), null);
  assert.equal(classifyLink("https://youtu.be/abc"), "youtube");
  assert.equal(classifyLink("https://vm.tiktok.com/abc"), "tiktok");
  assert.equal(classifyLink("https://example.com/post"), "blog");
});

test("a caption can suggest a place name", () => {
  assert.equal(guessPlaceQuery("Best vegan burrito at Burrito Amor #tulum"), "Burrito Amor");
});

test("MCP provenance requires a source, own knowledge, or a named friend", () => {
  assert.throws(() => resolveProvenance({}), (error: unknown) => {
    assert.ok(error instanceof DomainError);
    assert.match(error.message, /own_knowledge/);
    assert.equal(error.message, MISSING_SOURCE_MESSAGE);
    return true;
  });
  const own = resolveProvenance({ provenance: "own_knowledge" });
  assert.equal(own[0]?.type, "friend");
  assert.equal(own[0]?.authorName, "You");
  assert.throws(() => resolveProvenance({ provenance: "friend_tip" }), DomainError);
  const friend = resolveProvenance({ provenance: "friend_tip", friendName: "Sofia", note: "Go early" });
  assert.equal(friend[0]?.authorName, "Sofia");
  const linked = resolveProvenance({
    note: "The jackfruit burrito is the one to get.",
    sources: [{ type: "tiktok", url: "https://www.tiktok.com/@tulumfoodie/video/1", authorHandle: "@tulumfoodie" }],
  });
  assert.equal(linked[0]?.url?.startsWith("https://"), true);
  assert.throws(
    () => resolveProvenance({ note: "Trust me", sources: [{ type: "google" }] }),
    DomainError,
  );
});

test("the same place name matches and reposts count once", () => {
  assert.equal(samePlaceName("Burrito Amor", "burrito  amor"), true);
  assert.equal(samePlaceName("Raw Love", "Hartwood"), false);
  const sources = [
    source("1", "https://tiktok.com/video/1", "tiktok", "ada"),
    source("2", "https://www.tiktok.com/video/1/", "tiktok", "ada"),
    source("3", "https://reddit.com/r/tulum/1", "reddit", "bob"),
  ];
  assert.equal(independentSourceCount(sources), 2);
  assert.match(badgeForSources(sources) ?? "", /TikTok/);
});

test("a note with no link says the source was not recorded", () => {
  const note: PlaceNoteRecord = {
    id: "n1",
    placeId: "p1",
    kind: "research",
    body: "Go early",
    addedBy: null,
    createdAt: "2026-12-15T00:00:00.000Z",
    updatedAt: "2026-12-15T00:00:00.000Z",
  };
  const views = notesForPlace("p1", [note], [], []);
  assert.equal(views[0]?.missing, true);
});

function source(id: string, url: string, type: PlaceSourceRecord["sourceType"], handle: string): PlaceSourceRecord {
  return {
    id,
    mapId: "m",
    placeId: "p",
    sourceType: type,
    url,
    canonicalUrl: canonicalSourceUrl(url),
    externalId: null,
    authorName: null,
    authorHandle: handle,
    title: null,
    snippet: null,
    publishedAt: null,
    capturedAt: "2026-12-15T00:00:00.000Z",
    addedBy: null,
    addedVia: "app",
    aiClientName: null,
    metadata: {},
    createdAt: "2026-12-15T00:00:00.000Z",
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
