import assert from "node:assert/strict";
import test from "node:test";

import { DomainError } from "@/lib/domain/errors";
import { buildTestRunPrompt } from "@/lib/test-runs/prompt";
import {
  memoryClearRun,
  memoryCreateRun,
  memoryGetDetail,
  memorySavePlace,
  presentTestRun,
  summarizePlaces,
  type TestRunMemory,
} from "@/lib/test-runs/model";

function emptyStore(): TestRunMemory {
  return { runs: [], places: [] };
}

test("test run prompt names the id and forbids map pins", () => {
  const prompt = buildTestRunPrompt({
    testRunId: "run-123",
    areaQuery: "Roma Norte & Condesa, Mexico City",
    aiName: "Claude",
  });
  assert.match(prompt, /test_run_id "run-123"/);
  assert.match(prompt, /save_test_run_place/);
  assert.match(prompt, /TikTok/);
  assert.match(prompt, /Do not call add_place/);
  assert.match(prompt, /Roma Norte/);
});

test("MCP save path stores a place against the active run", () => {
  const store = emptyStore();
  const run = memoryCreateRun(store, "user-1", {
    aiName: "Claude",
    areaQuery: "Roma Norte & Condesa, Mexico City",
    label: "Claude Roma test",
  });
  const place = memorySavePlace(store, "user-1", {
    testRunId: run.id,
    name: "Contramar",
    creatorSays: "Order the tuna tostadas.",
    sources: [
      {
        platform: "tiktok",
        url: "https://www.tiktok.com/@foodie/video/1",
        creatorHandle: "@foodie",
        followerCount: 120_000,
        postViews: 50_000,
        postLikes: null,
        quote: "Best lunch in Condesa",
      },
    ],
  });
  assert.equal(place.name, "Contramar");
  assert.equal(place.sources[0]?.followerCount, 120_000);
  assert.equal(place.sources[0]?.postLikes, null);

  const detail = memoryGetDetail(store, "user-1", run.id);
  assert.ok(detail);
  assert.equal(detail.summary.placeCount, 1);
  assert.equal(detail.summary.placesWithAudienceData, 1);
  assert.equal(detail.summary.platforms.tiktok, 1);
  assert.equal(presentTestRun(detail).places[0]?.sources[0]?.creator_handle, "@foodie");
});

test("MCP save rejects foreign or cleared runs and bad sources", () => {
  const store = emptyStore();
  const run = memoryCreateRun(store, "user-1", { aiName: "ChatGPT", areaQuery: "Condesa" });
  assert.throws(
    () =>
      memorySavePlace(store, "user-2", {
        testRunId: run.id,
        name: "Somewhere",
        sources: [{ platform: "instagram", url: "https://instagram.com/p/1" }],
      }),
    (error: unknown) => error instanceof DomainError && error.code === "NOT_FOUND",
  );
  assert.throws(
    () =>
      memorySavePlace(store, "user-1", {
        testRunId: run.id,
        name: "No link",
        sources: [],
      }),
    DomainError,
  );
  assert.throws(
    () =>
      memorySavePlace(store, "user-1", {
        testRunId: run.id,
        name: "Bad platform",
        sources: [{ platform: "google" as "tiktok", url: "https://maps.google.com/1" }],
      }),
    DomainError,
  );
});

test("MCP clear path deletes only that run's places", () => {
  const store = emptyStore();
  const left = memoryCreateRun(store, "user-1", { aiName: "Claude", areaQuery: "Roma Norte" });
  const right = memoryCreateRun(store, "user-1", { aiName: "ChatGPT", areaQuery: "Condesa" });
  memorySavePlace(store, "user-1", {
    testRunId: left.id,
    name: "Left place",
    sources: [{ platform: "x", url: "https://x.com/a/status/1", creatorHandle: "@a" }],
  });
  memorySavePlace(store, "user-1", {
    testRunId: right.id,
    name: "Right place",
    sources: [{ platform: "reddit", url: "https://reddit.com/r/mexico/1", creatorHandle: "u/b" }],
  });

  const cleared = memoryClearRun(store, "user-1", left.id);
  assert.equal(cleared.deletedPlaces, 1);
  assert.equal(store.runs.some((run) => run.id === left.id), false);
  assert.equal(store.runs.some((run) => run.id === right.id), true);
  assert.equal(store.places.length, 1);
  assert.equal(store.places[0]?.name, "Right place");

  assert.throws(() => memoryClearRun(store, "user-2", right.id), DomainError);
});

test("summary counts audience gaps", () => {
  const summary = summarizePlaces([
    {
      id: "1",
      testRunId: "r",
      name: "A",
      creatorSays: null,
      createdAt: "2026-12-15T00:00:00.000Z",
      sources: [
        {
          platform: "youtube",
          url: "https://youtube.com/watch?v=1",
          creatorHandle: "@y",
          followerCount: null,
          postViews: null,
          postLikes: null,
          quote: null,
        },
      ],
    },
    {
      id: "2",
      testRunId: "r",
      name: "B",
      creatorSays: "Go",
      createdAt: "2026-12-15T00:00:01.000Z",
      sources: [
        {
          platform: "instagram",
          url: "https://instagram.com/p/2",
          creatorHandle: "@i",
          followerCount: 10,
          postViews: null,
          postLikes: 3,
          quote: "Loved it",
        },
      ],
    },
  ]);
  assert.equal(summary.placeCount, 2);
  assert.equal(summary.placesWithAudienceData, 1);
  assert.equal(summary.platforms.youtube, 1);
  assert.equal(summary.platforms.instagram, 1);
});
