import assert from "node:assert/strict";
import { test } from "node:test";

import { detailsToKeepBack, isWithoutChildren, withoutDetails } from "./for-request";

test("a request that rules children out is recognised", () => {
  for (const text of ["Date night in Leith", "dinner without the kids", "just me tonight", "somewhere adults-only", "a romantic weekend"]) {
    assert.equal(isWithoutChildren(text), true, text);
  }
  for (const text of ["things to do with kids tomorrow", "best tacos near me", "family night out", "solo parent with a toddler", "date night, but the baby is coming"]) {
    assert.equal(isWithoutChildren(text), false, text);
  }
});

test("finding and planning keep what matters, and other requests keep the sensitive details back", () => {
  assert.deepEqual(detailsToKeepBack("find", "things to do tomorrow"), []);
  assert.deepEqual(detailsToKeepBack("plan", "a romantic weekend"), ["children", "companions"]);
  for (const kind of ["answer", "edit", "log_visit"] as const) {
    const keptBack = detailsToKeepBack(kind, "is it open today?");
    for (const field of ["children", "accessNeeds", "notes"] as const) assert.ok(keptBack.includes(field));
    assert.ok(!keptBack.includes("dietary") && !keptBack.includes("dealbreakers"));
  }
});

test("details kept back are removed, and the original profile is left alone", () => {
  const profile = { dietary: ["Vegan"], children: ["4-7"], declinedSuggestions: ["a"] };
  assert.deepEqual(withoutDetails(profile, ["children"]), { dietary: ["Vegan"] });
  assert.deepEqual(profile.children, ["4-7"]);
});
