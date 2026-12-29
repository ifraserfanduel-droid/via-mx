import assert from "node:assert/strict";
import test from "node:test";

import { photoPageAt } from "./photo-page.ts";

test("the counter follows the nearest photo", () => {
  assert.equal(photoPageAt(0, 300, 5), 0);
  assert.equal(photoPageAt(140, 300, 5), 0);
  assert.equal(photoPageAt(160, 300, 5), 1);
  assert.equal(photoPageAt(1200, 300, 5), 4);
});

test("overscroll and missing sizes stay on a real photo", () => {
  assert.equal(photoPageAt(-80, 300, 5), 0);
  assert.equal(photoPageAt(1900, 300, 5), 4);
  assert.equal(photoPageAt(100, 0, 5), 0);
  assert.equal(photoPageAt(100, 300, 0), 0);
});
