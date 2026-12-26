import assert from "node:assert/strict";
import { test } from "node:test";

import { withPickDetails } from "./pick-details.ts";

test("a search asks for its reason, the price and the menu on every added place", () => {
  const prompt = withPickDetails("Find me pizza.", "Best pizza");
  assert.ok(prompt.startsWith("Find me pizza."));
  assert.match(prompt, /"You were looking for: Best pizza\."/);
  assert.match(prompt, /price per person/);
  assert.match(prompt, /add_place_note/);
  assert.match(prompt, /"Menu:"/);
});

test("the reason is one short, plain line", () => {
  const prompt = withPickDetails("Ask", `  a "quoted"\nrequest ${"x".repeat(100)}  `);
  const reason = prompt.match(/You were looking for: ([^"]*)\."/)?.[1] ?? "";
  assert.ok(reason.startsWith("a quoted request"));
  assert.ok(reason.length <= 60);
});

test("an empty search label adds no reason", () => {
  assert.doesNotMatch(withPickDetails("Ask", "  "), /You were looking for/);
});
