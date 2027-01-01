import assert from "node:assert/strict";
import test from "node:test";

import { cityToStart, EVERYWHERE, gatherEverywhere, isCity, listLabel, mapForPlace, newCity, type FilingMap } from "./filing.ts";

const edinburgh: FilingMap = { id: "edi", kind: "hometown", centerLat: 55.95, centerLng: -3.19 };
const rome: FilingMap = { id: "rome", kind: "hometown", centerLat: 41.9, centerLng: 12.5 };
const everywhere: FilingMap = { id: "all", kind: "hometown", centerLat: 0, centerLng: 0, isEverywhere: true };
const romeTrip: FilingMap = { id: "trip", kind: "trip", centerLat: 41.9, centerLng: 12.5 };
const trastevere = { lat: 41.889, lng: 12.47 };
const bali = { lat: -8.5, lng: 115.26 };

test("a place goes to its own city, whichever map is open", () => {
  assert.equal(mapForPlace(trastevere, [edinburgh, rome, everywhere], "edi"), "rome");
  assert.equal(mapForPlace(trastevere, [edinburgh, rome, everywhere], null), "rome");
});

test("a place with no city yet waits in Everywhere", () => {
  assert.equal(mapForPlace(bali, [edinburgh, rome, everywhere], "edi"), null);
  assert.equal(mapForPlace({ lat: 0.1, lng: 0.1 }, [everywhere], "all"), null);
});

test("an open trip keeps places that are on it, but other trips are not filled by surprise", () => {
  assert.equal(mapForPlace(trastevere, [rome, romeTrip], "trip"), "trip");
  assert.equal(mapForPlace(trastevere, [edinburgh, romeTrip], "edi"), null);
});

test("someone else's city is used only when it is open and you can edit it", () => {
  const theirs: FilingMap = { ...rome, id: "theirs", accessRole: "editor" };
  assert.equal(mapForPlace(trastevere, [theirs], null), null);
  assert.equal(mapForPlace(trastevere, [theirs], "theirs"), "theirs");
  assert.equal(mapForPlace(trastevere, [{ ...theirs, accessRole: "viewer" }], "theirs"), null);
});

test("the nearest of two close cities wins", () => {
  const leith: FilingMap = { ...edinburgh, id: "leith", centerLat: 55.975, centerLng: -3.17 };
  assert.equal(mapForPlace({ lat: 55.976, lng: -3.171 }, [edinburgh, leith], null), "leith");
});

test("Everywhere is not a city", () => {
  assert.equal(isCity(everywhere), false);
  assert.equal(isCity(rome), true);
  assert.equal(isCity(romeTrip), false);
});

test("Everywhere shows every place once, and says which city a list is from", () => {
  const content = (map: FilingMap, title: string, places: [string, string | null][]) =>
    ({
      map: { ...map, title },
      lists: [{ id: `${map.id}-list`, name: "Pizza" }, { id: `${map.id}-empty`, name: "Empty" }],
      places: places.map(([id, googlePlaceId]) => ({ id, googlePlaceId, listId: `${map.id}-list` })),
      sources: places.map(([id]) => ({ id: `s-${id}`, placeId: id })),
      notes: [],
      noteLinks: [],
    }) as unknown as Parameters<typeof gatherEverywhere>[0];
  const view = gatherEverywhere(content(everywhere, "Everywhere", [["bali", "g1"]]), [
    content(romeTrip, "Rome trip", [["copy", "g2"], ["only-on-trip", "g3"], ["pin", null]]),
    content(rome, "Rome", [["original", "g2"]]),
  ]);
  assert.deepEqual(view.places.map((place) => place.id), ["bali", "original", "only-on-trip", "pin"]);
  assert.deepEqual(view.lists.map(listLabel), ["Pizza", "Empty", "Pizza · Rome", "Pizza · Rome trip"]);
  assert.equal(view.sources.some((source) => source.placeId === "copy"), false);
  assert.equal(view.map.id, "all");
});

test("a city to start is written and read the same way", () => {
  assert.equal(cityToStart(newCity("Rome")), "Rome");
  assert.equal(cityToStart("some-map-id"), null);
  assert.equal(cityToStart(EVERYWHERE), null);
});
