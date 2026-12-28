import assert from "node:assert/strict";
import test from "node:test";

import { acceptedTerms, CHOICE_ICONS, setupHeading, termsAcceptance } from "./setup";
import { BUDGETS, COMPANIONS, DIETARY, FOOD_AND_DRINK_VIBES, GETTING_AROUND, INTERESTS } from "./model";

test("agreeing to the terms is remembered until they change", () => {
  assert.equal(acceptedTerms(termsAcceptance(new Date(0))), true);
  assert.equal(acceptedTerms({ terms_version: "2020-01-01" }), false);
  assert.equal(acceptedTerms({}), false);
  assert.equal(acceptedTerms(undefined), false);
});

test("every setup icon belongs to a real choice", () => {
  const choices: readonly string[] = [...BUDGETS, ...COMPANIONS, ...DIETARY, ...FOOD_AND_DRINK_VIBES, ...GETTING_AROUND, ...INTERESTS];
  for (const option of Object.keys(CHOICE_ICONS)) assert.ok(choices.includes(option), option);
});

test("the setup greets people by name only when there is one", () => {
  assert.equal(setupHeading(1, "Sam").title, "Hungry, Sam?");
  assert.equal(setupHeading(1, "").title, "Hungry?");
});
