import assert from "node:assert/strict";
import { test } from "node:test";

import { isPreferredAi, PREFERRED_AIS } from "../ai/launch";
import { normalizeProfile } from "./model";

test("every assistant the app offers is kept as a preference", () => {
  for (const preferredAi of PREFERRED_AIS) assert.equal(normalizeProfile({ preferredAi }).preferredAi, preferredAi);
  assert.equal(normalizeProfile({ preferredAi: "other" }).preferredAi, null);
});

test("a saved Gemini preference falls back to choosing again, while older apps can still send it", () => {
  assert.equal(normalizeProfile({ preferredAi: "gemini" }).preferredAi, null);
  assert.equal(isPreferredAi("gemini"), true);
});

test("who they travel with and how is kept, and profiles saved before these questions still load", () => {
  const taste = normalizeProfile({
    tasteProfile: { children: ["Ages 3-6", "No children"], gettingAround: ["Walking", "Rocket"], accessNeeds: ["Short walks"] },
  }).tasteProfile;
  assert.deepEqual(taste.children, ["No children"]);
  assert.deepEqual(taste.gettingAround, ["Walking"]);
  assert.deepEqual(taste.accessNeeds, ["Short walks"]);
  assert.deepEqual(normalizeProfile({ tasteProfile: { dietary: ["Vegan"] } }).tasteProfile.children, []);
});
