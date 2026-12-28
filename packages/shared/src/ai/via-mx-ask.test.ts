import assert from "node:assert/strict";
import { test } from "node:test";

import type { ClientMap } from "../domain/types";
import { customAsk, localInfluencersAsk, viaMxBuiltInSearches } from "./launch.ts";
import { toggleCompany, withCompany, withoutCompany, withSearchLabel } from "./via-mx-ask.ts";

const map = { title: "Edinburgh", destination: null, kind: "hometown", tripBrief: {} } as unknown as ClientMap;
const trip = { title: "Italy", destination: "Rome", kind: "trip", tripBrief: { stayName: "Hotel Uno" } } as unknown as ClientMap;

test("a typed question is sent as typed, with only the connector and map in front", () => {
  assert.equal(
    customAsk(map, "  is the pitt\nopen today? "),
    'Use the Via-MX connector with my map "Edinburgh": is the pitt open today?',
  );
});

test("a prompt that already names the connector is not wrapped twice", () => {
  const once = customAsk(map, "find bars");
  assert.equal(customAsk(map, once), once);
});

test("every built-in search is one short line without instructions", () => {
  for (const from of [map, trip]) {
    for (const { label, prompt } of [localInfluencersAsk(from), ...viaMxBuiltInSearches(from)]) {
      assert.ok(prompt.startsWith("Use the Via-MX connector with my map "), label);
      assert.ok(!prompt.includes("\n"), label);
      assert.ok(prompt.length < 260, `${label} is ${prompt.length} characters`);
      assert.doesNotMatch(prompt, /search_places|get_user_profile|get_ai_guide/, label);
    }
  }
});

test("who is coming is sent only when it differs from usual", () => {
  assert.equal(withCompany("Ask.", ["As usual"]), "Ask.");
  assert.equal(withCompany("Ask.", ["Just me"]), "Ask. Coming this time: just me.");
  assert.equal(withCompany("Ask.", ["Partner", "Dog"]), "Ask. Coming this time: me and my partner, my dog, nobody else.");
});

test("who is coming can be removed again for the shared history", () => {
  for (const coming of [["Just me"], ["Partner"], ["Partner", "Friends", "Kids", "Dog"]]) {
    assert.equal(withoutCompany(withSearchLabel(withCompany("Ask.", coming), "Eat")), "Ask. Search: Eat.");
  }
});

test("as usual and just me stand alone, and the rest combine", () => {
  assert.deepEqual(toggleCompany(["As usual"], "Partner"), ["Partner"]);
  assert.deepEqual(toggleCompany(["Partner"], "Dog"), ["Partner", "Dog"]);
  assert.deepEqual(toggleCompany(["Partner", "Dog"], "Dog"), ["Partner"]);
  assert.deepEqual(toggleCompany(["Partner"], "Partner"), ["As usual"]);
  assert.deepEqual(toggleCompany(["Partner", "Dog"], "Just me"), ["Just me"]);
  assert.deepEqual(toggleCompany(["Just me"], "As usual"), ["As usual"]);
});

test("the search label is one short, plain line", () => {
  assert.equal(withSearchLabel("Ask.", ' a "quoted"\nrequest. '), "Ask. Search: a quoted request.");
  assert.ok(withSearchLabel("", "x".repeat(100)).length < 75);
  assert.equal(withSearchLabel("Ask", "  "), "Ask");
});
