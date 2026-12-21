import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_QUICK_FILTER_IDS, QUICK_FILTER_LIMIT, sanitizeQuickFilterIds } from "./quick-filters";

test("quick filters fall back to the default set", () => {
  assert.deepEqual(sanitizeQuickFilterIds(null), [...DEFAULT_QUICK_FILTER_IDS]);
  assert.deepEqual(sanitizeQuickFilterIds(["not-a-tag"]), [...DEFAULT_QUICK_FILTER_IDS]);
});

test("quick filters keep known tags, drop duplicates, and cap the list", () => {
  const ids = sanitizeQuickFilterIds([
    "vegan",
    "vegan",
    "steak",
    "wine-bar",
    "great-cocktails",
    "outdoor-seating",
    "pub",
    "cafe",
    "restaurant",
    "bar",
    "pub",
  ]);
  assert.deepEqual(ids, [
    "vegan",
    "steak",
    "wine-bar",
    "great-cocktails",
    "outdoor-seating",
    "pub",
    "cafe",
    "restaurant",
  ]);
  assert.equal(ids.length, QUICK_FILTER_LIMIT);
});
