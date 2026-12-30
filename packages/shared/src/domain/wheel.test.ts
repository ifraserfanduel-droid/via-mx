import assert from "node:assert/strict";
import { test } from "node:test";

import { wheelCopies, wheelRest, wheelStart } from "./wheel.ts";

test("a row that fits is shown once", () => {
  assert.equal(wheelCopies(320, 390), 1);
  assert.equal(wheelCopies(0, 390), 1);
  assert.equal(wheelStart(320, 1), 0);
});

test("a longer row has room for a hard flick on both sides", () => {
  for (const width of [400, 1100, 4000]) {
    const copies = wheelCopies(width, 390);
    assert.equal(copies % 2, 1);
    assert.ok(((copies - 1) / 2) * width >= 1600);
  }
});

test("coming to rest moves back by whole turns only", () => {
  const start = wheelStart(1100, 5);
  assert.equal(wheelRest(start, 1100, 5), start);
  assert.equal(wheelRest(start + 2200 + 37, 1100, 5), start + 37);
  assert.equal(wheelRest(start - 1100 - 37, 1100, 5), start - 37);
});
