import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyFilters, filterTagView, legendFilterTag, toggleSearch, visiblePlaces } from "./filters.ts";
import { cleanSearchTitle, searchGroups, type SearchEvent } from "./searches.ts";
import type { PlaceRecord } from "./types.ts";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 26, 9, minute)).toISOString();
const add = (id: string, minute: number, title?: string): SearchEvent => ({
  kind: "mcp_action",
  toolName: "add_place",
  metadata: { place_id: id, ...(title ? { search_title: title } : {}) },
  createdAt: at(minute),
});
const ask = (minute: number): SearchEvent => ({ kind: "prompt_launched", toolName: null, metadata: {}, createdAt: at(minute) });
const place = (id: string, listId: string) => ({ id, listId, name: id, tags: [], visited: false }) as unknown as PlaceRecord;
const lists = [
  { id: "s", name: "Saunas" },
  { id: "p", name: "Pizza" },
];
const places = [place("s1", "s"), place("s2", "s"), place("p1", "p"), place("p2", "p")];
const brief = (events: SearchEvent[]) => searchGroups(events, places, lists).map((group) => [group.label, group.placeIds]);

test("untitled saves split at each question and take their list's name, newest first", () => {
  assert.deepEqual(brief([add("p1", 5), add("p2", 6), ask(9), add("s1", 12), add("s2", 13), ask(20)]), [
    ["Saunas", ["s1", "s2"]],
    ["Pizza", ["p1", "p2"]],
  ]);
});

test("questions typed straight into the assistant are told apart by time", () => {
  assert.equal(brief([add("p1", 0), add("s1", 45)]).length, 2);
  assert.equal(brief([add("p1", 0), add("s1", 20)]).length, 1);
});

test("a title names the search, and the same title is the same search", () => {
  assert.deepEqual(brief([add("s1", 1, "Leith saunas"), add("p1", 2, "Pizza night"), add("s2", 50, "leith  saunas")]), [
    ["leith saunas", ["s2", "s1"]],
    ["Pizza night", ["p1"]],
  ]);
});

test("a titled search includes places that were already saved", () => {
  const bulk: SearchEvent = {
    kind: "mcp_action",
    toolName: "bulk_add_places",
    metadata: { place_ids: ["s1"], found_ids: ["s2"], search_title: "Saunas" },
    createdAt: at(3),
  };
  const source = { ...add("p1", 4, "Saunas"), toolName: "add_place_source" };
  assert.deepEqual(brief([bulk, source]), [["Saunas", ["s1", "s2", "p1"]]]);
  assert.deepEqual(brief([{ ...add("p1", 4), toolName: "add_place_source" }]), []);
});

test("deleted places drop out, and so does a search with none left", () => {
  assert.deepEqual(brief([add("gone", 1), ask(2), add("s1", 3), add("gone", 4)]), [["Saunas", ["s1"]]]);
});

test("titles are tidied and kept short", () => {
  assert.equal(cleanSearchTitle('  "Leith\n saunas" '), "Leith saunas");
  assert.equal(cleanSearchTitle("x".repeat(90))?.length, 40);
  assert.equal(cleanSearchTitle("  "), null);
  assert.equal(cleanSearchTitle(3), null);
});

test("two chosen searches show both sets", () => {
  const searches = searchGroups([add("s1", 1), ask(2), add("p1", 3)], places, lists);
  const shown = (filters: typeof emptyFilters) => visiblePlaces({ places, stops: [], searches }, filters).map((item) => item.id);
  const saunas = toggleSearch(emptyFilters, "saunas");
  assert.deepEqual(shown(saunas), ["s1"]);
  assert.deepEqual(shown(toggleSearch(saunas, "pizza")), ["s1", "p1"]);
  assert.deepEqual(shown(toggleSearch(saunas, "saunas")).length, 4);
});

test("a chosen icon is shown with the same icon and name it was picked with", () => {
  for (const key of ["landmark", "cocktail-bar", "coffee", "family", "candle"]) {
    assert.equal(filterTagView(legendFilterTag(key)).icon, key);
  }
});
