import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyFilters } from "./filters.ts";
import { searchSaved, shareArguments, shareFromRow, suggestShareTitle } from "./shares.ts";
import type { ListRecord, PlaceRecord } from "./types.ts";

const lists = [{ id: "l1", name: "Mexican" }, { id: "l2", name: "Bars" }] as ListRecord[];
const places = [
  { id: "a", name: "Café Olé", address: "1 Leith Walk", listId: "l1" },
  { id: "b", name: "El Cartel", address: "64 Thistle St", listId: "l1" },
  { id: "c", name: "Leith Depot", address: null, listId: "l2" },
] as PlaceRecord[];

test("a version is named after what the filters show", () => {
  assert.equal(suggestShareTitle("Edinburgh", emptyFilters, lists, []), "Edinburgh");
  assert.match(suggestShareTitle("Edinburgh", { ...emptyFilters, tags: ["vegan"] }, lists, []), /^Edinburgh: Vegan$/i);
  const searches = [{ id: "s", label: "Saunas", placeIds: [] }];
  assert.equal(suggestShareTitle("Edinburgh", { ...emptyFilters, searches: ["s"] }, lists, searches), "Edinburgh: Saunas");
  assert.equal(suggestShareTitle("Edinburgh", { ...emptyFilters, listId: "l2" }, lists, []), "Edinburgh: Bars");
  assert.equal(suggestShareTitle("x".repeat(200), emptyFilters, lists, []).length, 80);
});

test("saved places are found by name, address or list, names first and accents ignored", () => {
  assert.deepEqual(searchSaved(places, lists, "cafe ole").map((place) => place.id), ["a"]);
  assert.deepEqual(searchSaved(places, lists, "leith").map((place) => place.id), ["c", "a"]);
  assert.deepEqual(searchSaved(places, lists, "mexican").map((place) => place.id), ["a", "b"]);
  assert.deepEqual(searchSaved(places, lists, "  "), []);
  assert.equal(searchSaved(places, lists, "e", 2).length, 2);
});

test("rows and save arguments keep every sharing choice", () => {
  const share = shareFromRow({
    id: "s", map_id: "m", title: "Pubs", slug: "pubs-1", is_public: true, in_discover: false, include_notes: false,
    updated_at: "2026-12-30", maps: { title: "Edinburgh" }, map_share_places: [{ place_id: "a" }, { place_id: "b" }],
  });
  assert.equal(share.mapTitle, "Edinburgh");
  assert.deepEqual(share.placeIds, ["a", "b"]);
  assert.deepEqual(shareArguments({ ...share, title: " Pubs " }), {
    target_map: "m", target_share: "s", share_title: "Pubs", place_ids: ["a", "b"],
    make_public: true, with_notes: false, show_in_discover: false,
  });
});
