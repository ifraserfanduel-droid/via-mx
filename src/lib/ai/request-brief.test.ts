import assert from "node:assert/strict";
import { test } from "node:test";

import { inferSourceGuidedIntent, INTENT_SPECS, buildSourceGuidedAsk, type SourceGuidedIntent } from "@via-mx/shared/ai/source-guided-ask";

import type { ClientMap } from "@/lib/domain/types";
import { VIA_MX_AI_GUIDE_MD } from "./guide";
import { BOOKING_RULE, HOURS_RULE, MENU_RULE, PLACE_NOTE_RULE, REQUEST_RULE, SOURCES_RULE, VEGAN_RULE } from "./planning-rules";
import { renderPlaybook } from "./playbooks";
import { mapDigest, pickMap, rulesFor, stillNeeded } from "./request-brief";

const edinburgh = { id: "1", title: "Edinburgh", destination: null };
const rome = { id: "2", title: "Summer", destination: "Rome" };
const base = { request: "find tacos", map: edinburgh, shared: false, canEdit: true, dietary: ["None"] };

test("a map is matched by title or destination, and never guessed", () => {
  assert.equal(pickMap([edinburgh, rome], { name: "edinburgh " }), edinburgh);
  assert.equal(pickMap([edinburgh, rome], { name: "Rome" }), rome);
  assert.equal(pickMap([edinburgh], {}), edinburgh);
  assert.equal(pickMap([edinburgh, rome], {}), null);
  assert.equal(pickMap([edinburgh], { name: "Paris" }), null);
  assert.equal(pickMap([edinburgh], { id: "9" }), null);
});

test("a question gets the hours rule and none of the pinning rules", () => {
  const rules = rulesFor({ ...base, kind: "answer", request: "is the pitt open today?" });
  assert.ok(rules.includes(REQUEST_RULE) && rules.includes(HOURS_RULE));
  assert.ok(!rules.includes(MENU_RULE) && !rules.includes("pin_mix"));
  assert.ok(rules.length < 3000, `${rules.length} characters`);
});

test("a search gets sources, menus and notes, and diet or group rules only when they apply", () => {
  const solo = rulesFor({ ...base, kind: "find" });
  for (const rule of [SOURCES_RULE, MENU_RULE, BOOKING_RULE, PLACE_NOTE_RULE]) assert.ok(solo.includes(rule));
  assert.ok(solo.includes("search_title") && VIA_MX_AI_GUIDE_MD.includes("search_title"));
  assert.ok(!solo.includes(VEGAN_RULE) && !solo.includes("more than one member"));
  const group = rulesFor({ ...base, kind: "find", shared: true, dietary: ["Vegan"] });
  assert.ok(group.includes(VEGAN_RULE) && group.includes("more than one member"));
  assert.match(rulesFor({ ...base, kind: "edit", canEdit: false }), /only view this map/);
});

test("assistants that only read the guide or a playbook get the same rules", () => {
  for (const rule of [REQUEST_RULE, HOURS_RULE, SOURCES_RULE, MENU_RULE, BOOKING_RULE, PLACE_NOTE_RULE]) assert.ok(VIA_MX_AI_GUIDE_MD.includes(rule));
  for (const rule of [SOURCES_RULE, MENU_RULE, BOOKING_RULE, PLACE_NOTE_RULE]) assert.ok(renderPlaybook("date-night")?.includes(rule));
});

test("the server recognises every button from its short prompt", () => {
  const map = { title: "Edinburgh", destination: null } as unknown as ClientMap;
  for (const intent of Object.keys(INTENT_SPECS) as SourceGuidedIntent[]) {
    const expected = intent === "authentic-local" ? "hidden-gems" : intent;
    assert.equal(inferSourceGuidedIntent(buildSourceGuidedAsk(map, intent).split(": ")[1]), expected);
  }
});

test("a save lists only what is missing", () => {
  const done = { googlePlaceId: "g", icon: "museum", priceLevel: 1, researchNotes: "Free entry.", tags: ["museum"] };
  assert.deepEqual(stillNeeded(done), []);
  assert.equal(stillNeeded({ ...done, tags: ["restaurant"] }).length, 1);
  assert.equal(stillNeeded({ googlePlaceId: null, icon: null, priceLevel: null, researchNotes: null, tags: ["restaurant"] }).length, 5);
});

test("saved places come first only when a trip has some nearby", () => {
  assert.ok(!rulesFor({ ...base, kind: "find" }).includes("use_saved_places"));
  assert.ok(rulesFor({ ...base, kind: "plan", savedNearby: true }).includes("use_saved_places"));
});

test("the map summary says which places come from a city, and hides lists nothing can be added to", () => {
  const item = (id: string, listId: string, extra: object = {}) => ({ id, listId, name: id, googlePlaceId: null, tags: [], visited: false, isFavorite: false, ...extra });
  const digest = mapDigest({
    lists: [{ id: "a", name: "Food" }, { id: "linked:bars", name: "Bars" }],
    places: [item("own", "a"), item("mine", "a", { linked: { mine: true } }), item("theirs", "linked:bars", { linked: { mine: false } })],
  } as unknown as Parameters<typeof mapDigest>[0]);
  assert.deepEqual(digest.lists.map((list) => list.list_id), ["a", null]);
  assert.deepEqual(digest.places.map((place) => place.from_city_of), [undefined, "traveler", "someone else on the trip"]);
});
