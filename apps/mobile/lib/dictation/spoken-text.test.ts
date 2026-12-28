import assert from "node:assert/strict";
import test from "node:test";

import { addSpoken, asSearch, dictationProblem } from "./spoken-text";

test("spoken words follow what was typed", () => {
  assert.equal(addSpoken("", " tapas near the beach "), "tapas near the beach");
  assert.equal(addSpoken("A market morning, ", "one long lunch"), "A market morning, one long lunch");
  assert.equal(addSpoken("Keep this", "  "), "Keep this");
});

test("a spoken search has no closing punctuation", () => {
  assert.equal(asSearch("Coffee in Leith."), "Coffee in Leith");
  assert.equal(asSearch("St. Giles"), "St. Giles");
});

test("stopping or staying silent is not an error", () => {
  assert.equal(dictationProblem("aborted"), null);
  assert.equal(dictationProblem("no-speech"), null);
  assert.match(dictationProblem("network") ?? "", /internet/);
  assert.ok(dictationProblem("client"));
});
