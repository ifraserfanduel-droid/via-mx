import assert from "node:assert/strict";
import test from "node:test";

import type { ClientMap } from "../domain/types.ts";
import { buildCustomSourceGuidedAsk, buildSourceGuidedAsk, normalizeCityHintKey } from "./source-guided-ask.ts";

function stubMap(overrides: Partial<ClientMap> & { destination: string; title: string }): ClientMap {
  return {
    id: "m1",
    kind: "city",
    title: overrides.title,
    destination: overrides.destination,
    emoji: "📍",
    lists: [],
    places: [],
    tripBrief: {
      stayName: null,
      stayLat: null,
      stayLng: null,
      stops: [],
    },
    ...overrides,
  } as ClientMap;
}

test("city hint normalization", () => {
  assert.equal(normalizeCityHintKey("Manhattan", "NYC eats"), "new-york");
  assert.equal(normalizeCityHintKey("Greater London", "Trip"), "london");
  assert.equal(normalizeCityHintKey("CDMX", "Food"), "mexico-city");
});

test("pizza prompt for New York includes One Bite hint without hardcoded rankings", () => {
  const map = stubMap({ title: "NY Pizza", destination: "New York" });
  const prompt = buildSourceGuidedAsk(map, "pizza");
  assert.match(prompt, /One Bite/i);
  assert.match(prompt, /look up|verify|current/i);
  assert.match(prompt, /search_places/);
  assert.doesNotMatch(prompt, /#\d+ best pizza/i);
});

test("burgers prompt for London mentions burger awards and verification", () => {
  const map = stubMap({ title: "London burgers", destination: "London" });
  const prompt = buildSourceGuidedAsk(map, "burgers");
  assert.match(prompt, /101 Best Burger/i);
  assert.match(prompt, /Bleecker/i);
  assert.match(prompt, /do not treat past headlines as fact/i);
});

test("primary hub intents are broad eat drink things hidden gems", () => {
  const map = stubMap({ title: "Mexico City trip", destination: "Mexico City" });
  const eat = buildSourceGuidedAsk(map, "eat");
  assert.match(eat, /best places to eat/i);
  assert.match(eat, /search_places/);
  const hidden = buildSourceGuidedAsk(map, "hidden-gems");
  assert.match(hidden, /get_playbook\("hidden-gems"/);
  assert.match(hidden, /tourist trail/i);
});

test("local influencers for Mexico City", () => {
  const map = stubMap({ title: "CDMX", destination: "Mexico City" });
  const prompt = buildSourceGuidedAsk(map, "local-influencers");
  assert.match(prompt, /TikTok/i);
  assert.match(prompt, /two or more/i);
});

test("custom ask infers tacos", () => {
  const map = stubMap({ title: "CDMX tacos", destination: "Mexico City" });
  const prompt = buildCustomSourceGuidedAsk(map, "best tacos near Roma");
  assert.match(prompt, /taquerías|taco specialists/i);
  assert.match(prompt, /My question/i);
});