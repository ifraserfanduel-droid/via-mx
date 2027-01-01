import assert from "node:assert/strict";
import { test } from "node:test";

import type { PlaceSearchResult } from "@/lib/domain/types";

import { chooseFound } from "./post-match";

const google = (name: string, types: string[] = ["cafe"]) => ({ googlePlaceId: name, name, types }) as PlaceSearchResult;
const asked = (name: string, clear = true) => ({ name, hint: null, clear });

test("ticks a place when the name agrees", () => {
  assert.equal(chooseFound(asked("Milkman"), google("The Milkman"))?.sure, true);
  assert.equal(chooseFound(asked("Wellington Coffee"), google("Wellington Coffee - George Street"))?.sure, true);
});

test("offers a pinned place with a different name, without ticking it", () => {
  assert.equal(chooseFound(asked("Milkman"), google("Burr & Co"))?.sure, false);
});

test("drops a guess whose name does not agree", () => {
  assert.equal(chooseFound(asked("Rainy Day", false), google("Burr & Co")), null);
});

test("never offers a city or street as a place", () => {
  assert.equal(chooseFound(asked("Edinburgh"), google("Edinburgh", ["locality", "political"])), null);
});
