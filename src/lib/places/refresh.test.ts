import assert from "node:assert/strict";
import { test } from "node:test";

import type { PlaceRecord, PlaceSearchResult } from "@/lib/domain/types";
import { refreshPlaces } from "./refresh";

const now = new Date("2026-12-28T12:00:00Z");
const place = (id: string, extra: Partial<PlaceRecord> = {}) =>
  ({ id, googlePlaceId: `g-${id}`, name: id, tags: ["pub"], weekdayHours: ["Monday: Closed"], hoursFetchedAt: null, ...extra }) as PlaceRecord;
const found = (businessStatus: string, weekdayHours = ["Monday: Closed"]) => ({ businessStatus, weekdayHours }) as PlaceSearchResult;

function setup(results: Record<string, PlaceSearchResult | null>, allowed = 99) {
  const asked: string[] = [];
  const patches = new Map<string, Partial<PlaceRecord>>();
  let left = allowed;
  return {
    asked,
    patches,
    repo: { patchPlace: async (id: string, patch: Partial<PlaceRecord>) => (patches.set(id, patch), null) },
    options: {
      limit: 20,
      maxAgeDays: 7,
      now,
      allow: async () => left-- > 0,
      lookup: async (id: string) => {
        asked.push(id);
        if (!(id in results)) throw new Error("offline");
        return results[id];
      },
    },
  };
}

test("closures, reopenings and new hours are reported and saved", async () => {
  const run = setup({
    "g-a": found("CLOSED_PERMANENTLY"),
    "g-b": found("OPERATIONAL"),
    "g-c": found("OPERATIONAL", ["Monday: 9:00 AM – 5:00 PM"]),
    "g-d": found("OPERATIONAL"),
    "g-e": null,
  });
  const places = [place("a"), place("b", { tags: ["pub", "temporarily-closed"] }), place("c"), place("d"), place("e")];
  const { changes, checked } = await refreshPlaces(run.repo, places, run.options);
  assert.equal(checked, 5);
  assert.deepEqual(changes.map((item) => [item.name, item.change.slice(0, 11)]), [["a", "Permanently"], ["b", "Open again"], ["c", "Usual hours"], ["e", "No longer f"]]);
  assert.deepEqual(run.patches.get("a")?.tags, ["pub", "permanently-closed"]);
  assert.deepEqual(places[1].tags, ["pub"]);
  assert.equal(run.patches.get("d")?.updatedAt, undefined);
});

test("recent, demo and dropped-pin places are never paid for", async () => {
  const run = setup({});
  const places = [place("a", { hoursFetchedAt: "2026-12-25T12:00:00Z" }), place("b", { googlePlaceId: "demo:x" }), place("c", { googlePlaceId: "geo:1,2" })];
  assert.equal((await refreshPlaces(run.repo, places, run.options)).checked, 0);
  assert.deepEqual(run.asked, []);
});

test("the oldest check goes first, and the allowance stops the run", async () => {
  const run = setup({ "g-a": found("OPERATIONAL"), "g-b": found("OPERATIONAL") }, 1);
  const outcome = await refreshPlaces(run.repo, [place("a", { hoursFetchedAt: "2026-12-01T00:00:00Z" }), place("b")], run.options);
  assert.deepEqual(run.asked, ["g-b"]);
  assert.ok(outcome.limit_reached && outcome.remaining === 1);
});

test("a failed allowance check stops the run without throwing", async () => {
  const run = setup({ "g-a": found("OPERATIONAL") });
  const outcome = await refreshPlaces(run.repo, [place("a")], { ...run.options, allow: async () => Promise.reject(new Error("database")) });
  assert.ok(outcome.limit_reached);
  assert.deepEqual(run.asked, []);
});

test("a failed lookup changes nothing and stays due", async () => {
  const run = setup({});
  const outcome = await refreshPlaces(run.repo, [place("a")], run.options);
  assert.deepEqual([outcome.checked, outcome.remaining, run.patches.size], [0, 1, 0]);
});
