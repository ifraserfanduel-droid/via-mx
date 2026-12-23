import assert from "node:assert/strict";
import { test } from "node:test";

import { isNewPlace, NEW_FOR_MS, seenKey } from "./new-places.ts";

const now = Date.parse("2026-12-23T12:00:00Z");
const place = (ageMs: number) => ({ id: "abcdef12-0000-4000-8000-000000000000", createdAt: new Date(now - ageMs).toISOString() });

test("a recently added place is new until it has been opened", () => {
  assert.equal(isNewPlace(place(1000), new Set(), now), true);
  assert.equal(isNewPlace(place(1000), new Set([seenKey(place(0).id)]), now), false);
});

test("old or undated places are not new", () => {
  assert.equal(isNewPlace(place(NEW_FOR_MS + 1), new Set(), now), false);
  assert.equal(isNewPlace({ id: "a", createdAt: "" }, new Set(), now), false);
});
