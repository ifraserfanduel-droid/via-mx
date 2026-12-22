import assert from "node:assert/strict";
import { test } from "node:test";

import { FREE_MONTHLY_SEARCHES, spendPlaceSearch } from "./allowance";

test("the free allowance is 50 searches a month", () => {
  assert.equal(FREE_MONTHLY_SEARCHES, 50);
});

test("spends one search for the user against the free allowance", async () => {
  const calls: [string, number][] = [];
  await spendPlaceSearch("user-1", async (userId, limit) => {
    calls.push([userId, limit]);
    return true;
  });
  assert.deepEqual(calls, [["user-1", 50]]);
});

test("refuses once the allowance is used and says when it resets", async () => {
  await assert.rejects(
    spendPlaceSearch("user-1", async () => false, new Date("2026-12-22T12:00:00Z")),
    { code: "SEARCH_LIMIT", message: "You've used your 50 free place searches this month. They reset on 1 January." },
  );
});
