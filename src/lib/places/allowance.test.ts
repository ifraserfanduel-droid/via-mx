import assert from "node:assert/strict";
import { test } from "node:test";

import { allowBackgroundCall, allowImportLookup, FREE_MONTHLY_SEARCHES, spendPlaceSearch } from "./allowance";

test("the free allowance is 50 searches a month", () => {
  assert.equal(FREE_MONTHLY_SEARCHES, 50);
});

test("spends one search for the user against the free allowance", async () => {
  const calls: [string, number, string][] = [];
  await spendPlaceSearch("user-1", async (userId, limit, kind) => {
    calls.push([userId, limit, kind]);
    return true;
  });
  assert.deepEqual(calls, [["user-1", 50, "search"]]);
});

test("refuses once the allowance is used and says when it resets", async () => {
  await assert.rejects(
    spendPlaceSearch("user-1", async () => false, new Date("2026-12-22T12:00:00Z")),
    { code: "SEARCH_LIMIT", message: "You've used your 50 free place searches this month. They reset on 1 January." },
  );
});

test("background calls have their own ceilings and report when they are used up", async () => {
  const calls: [number, string][] = [];
  const consume = async (_userId: string, limit: number, kind: string) => {
    calls.push([limit, kind]);
    return false;
  };
  for (const kind of ["autocomplete", "suggestion", "enrich", "refresh"] as const) {
    assert.equal(await allowBackgroundCall("user-1", kind, consume), false);
  }
  assert.deepEqual(calls, [[1000, "autocomplete"], [50, "suggestion"], [200, "enrich"], [200, "refresh"]]);
});

test("imported places have their own monthly limit", async () => {
  const calls: [number, string][] = [];
  const allowed = await allowImportLookup("user-1", async (_userId, limit, kind) => {
    calls.push([limit, kind]);
    return false;
  });
  assert.equal(allowed, false);
  assert.deepEqual(calls, [[200, "import"]]);
});
