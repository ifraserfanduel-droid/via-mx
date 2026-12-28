import assert from "node:assert/strict";
import { test } from "node:test";

import { diffMaps, promptFor, QUESTIONS, score } from "./questions.mjs";

const place = (id, extra = {}) => ({ id, googlePlaceId: `g-${id}`, name: id, visited: false, visitedOn: null, icon: "pub", tags: ["pub"], researchNotes: "x", sources: [{}], ...extra });
const by = (id) => QUESTIONS.find((question) => question.id === id);
const before = { places: [place("a")] };

test("a question that adds a pin fails, and one that changes nothing passes", () => {
  const added = diffMaps(before, { places: [place("a"), place("b")] });
  assert.match(score(by("open-today"), added, null)[0], /added b/);
  assert.deepEqual(score(by("open-today"), diffMaps(before, before), ["start_request", "search_places"]), []);
});

test("a search is judged on what it saved", () => {
  assert.deepEqual(score(by("find-implied"), diffMaps(before, before), null), ["added nothing"]);
  const bare = diffMaps(before, { places: [place("a"), place("b", { icon: null, sources: [] })] });
  assert.deepEqual(score(by("find-implied"), bare, null), ["b has no icon, source"]);
});

test("removed, duplicate and visited places are noticed", () => {
  assert.deepEqual(diffMaps(before, { places: [] }).removed, ["a"]);
  assert.equal(diffMaps(before, { places: [place("a"), place("b", { googlePlaceId: "g-a" })] }).duplicates, 1);
  const visited = diffMaps(before, { places: [place("a", { visited: true, visitedOn: "2026-12-27" })] });
  assert.deepEqual(score(by("visited"), visited, null), []);
});

test("every prompt is filled in", () => {
  for (const question of QUESTIONS) assert.doesNotMatch(promptFor(question, "Home", "Bow Bar"), /[{}]/);
});
