import assert from "node:assert/strict";
import { test } from "node:test";

import type { PlaceSearchResult } from "@/lib/domain/types";
import { findMatch } from "./candidates";
import type { SavedRow } from "./google-lists";

const LEITH = { lat: 55.975, lng: -3.17 };

function place(id: string, name: string, cid: string): PlaceSearchResult {
  return { googlePlaceId: id, name, ...LEITH, googleMapsUrl: `https://maps.google.com/?cid=${cid}` } as PlaceSearchResult;
}

function row(name: string, cid: string | null): SavedRow {
  return { name, note: null, url: null, cid, position: null } as SavedRow;
}

function source(places: PlaceSearchResult[], allowance = 10) {
  const looked: string[] = [];
  return {
    looked,
    findIds: async () => places.map((item) => item.googlePlaceId),
    details: async (id: string) => {
      looked.push(id);
      return places.find((item) => item.googlePlaceId === id) ?? null;
    },
    allow: async () => allowance-- > 0,
  };
}

test("one lookup is enough when the saved link agrees", async () => {
  const google = source([place("a", "The Roseleaf", "11"), place("b", "The Roseleaf", "22")]);
  const match = await findMatch(row("The Roseleaf", "11"), LEITH, google);
  assert.equal(match.status, "matched");
  assert.deepEqual(google.looked, ["a"]);
});

test("keeps looking when the first result is another branch", async () => {
  const google = source([place("a", "Pizza Posto", "11"), place("b", "Pizza Posto", "22")]);
  const match = await findMatch(row("Pizza Posto", "22"), LEITH, google);
  assert.equal(match.status, "matched");
  assert.equal(match.options[0].googlePlaceId, "b");
});

test("a shared name without a link is left for the person to check", async () => {
  const google = source([place("a", "Pizza Posto", "11"), place("b", "Pizza Posto", "22")]);
  assert.equal((await findMatch(row("Pizza Posto", null), LEITH, google)).status, "check");
});

test("never looks up more than three places", async () => {
  const google = source(["a", "b", "c", "d", "e"].map((id) => place(id, "Cafe", id)));
  await findMatch(row("Cafe", "99"), LEITH, google);
  assert.equal(google.looked.length, 3);
});

test("no paid lookup when Google has no match or the month is used up", async () => {
  const empty = source([]);
  assert.equal((await findMatch(row("Nowhere", null), LEITH, empty)).status, "missing");
  const spent = source([place("a", "Cafe", "1")], 0);
  assert.equal((await findMatch(row("Cafe", "1"), LEITH, spent)).status, "limit");
  assert.deepEqual(spent.looked, []);
});

test("running out part way never ticks a place for you", async () => {
  const google = source([place("a", "Cafe", "1"), place("b", "Cafe", "2")], 1);
  assert.equal((await findMatch(row("Cafe", null), LEITH, google)).status, "check");
});
