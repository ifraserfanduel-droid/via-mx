import assert from "node:assert/strict";
import test from "node:test";

import type { ClientMap } from "../domain/types.ts";
import { buildSourceGuidedAsk, inferSourceGuidedIntent, normalizeCityHintKey, sourceGuidanceFor } from "./source-guided-ask.ts";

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

function guidanceText(city: string, intent: Parameters<typeof sourceGuidanceFor>[1]): string {
  const { categories, specialists } = sourceGuidanceFor(normalizeCityHintKey(city, ""), intent);
  return [...categories, ...specialists].join("\n");
}

test("pizza guidance for New York includes One Bite hint without hardcoded rankings", () => {
  const text = guidanceText("New York", "pizza");
  assert.match(text, /One Bite/i);
  assert.match(text, /look up|verify|current/i);
  assert.match(text, /search_places/);
  assert.doesNotMatch(text, /#\d+ best pizza/i);
});

test("burgers guidance for London mentions burger awards and verification", () => {
  const text = guidanceText("London", "burgers");
  assert.match(text, /101 Best Burger/i);
  assert.match(text, /Bleecker/i);
  assert.match(text, /do not treat past headlines as fact/i);
});

test("primary hub intents are broad eat drink things hidden gems", () => {
  const map = stubMap({ title: "Mexico City trip", destination: "Mexico City" });
  assert.match(buildSourceGuidedAsk(map, "eat"), /best places to eat in Mexico City/i);
  assert.match(buildSourceGuidedAsk(map, "hidden-gems"), /tourist trail/i);
  assert.match(guidanceText("Mexico City", "eat"), /fondas/i);
});

test("local influencer guidance needs a post that was actually found", () => {
  const text = guidanceText("Mexico City", "local-influencers");
  assert.match(text, /TikTok/i);
  assert.match(text, /only add places backed by a post/i);
});

test("typed asks are matched to an intent on the server", () => {
  assert.equal(inferSourceGuidedIntent("best tacos near Roma"), "eat");
  assert.equal(inferSourceGuidedIntent("a romantic wine bar"), "date-night");
  assert.equal(inferSourceGuidedIntent("best café for working"), "coffee");
  assert.equal(inferSourceGuidedIntent("is the pitt open today"), null);
});
