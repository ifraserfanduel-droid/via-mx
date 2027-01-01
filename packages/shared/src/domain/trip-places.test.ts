import assert from "node:assert/strict";
import { test } from "node:test";

import { canKeep, ownLists, savedNearTrip, usedOnTripsText, withTripPlaces, type LinkedTripPlace } from "./trip-places.ts";
import type { AtlasSnapshot, ListRecord, PlaceRecord } from "./types.ts";

const ROME = { lat: 41.9, lng: 12.5 };
const MILAN = { lat: 45.46, lng: 9.19 };
const list = (id: string, name: string) => ({ id, name, emoji: "pizza", color: "#fff", mapId: "trip" }) as ListRecord;
const place = (id: string, at: { lat: number; lng: number }, extra: Partial<PlaceRecord> = {}) =>
  ({ id, name: id, googlePlaceId: `g-${id}`, mapId: "rome", listId: "food", icon: null, createdAt: "2027-01-01", ...at, ...extra }) as PlaceRecord;
const trip = (stops: object[] = [], places: PlaceRecord[] = []) =>
  ({ map: { id: "trip", kind: "trip", centerLat: 43.7, centerLng: 10.8, tripBrief: { stops } }, lists: [list("own", "Food")], places }) as unknown as AtlasSnapshot;
const city = (title: string, places: PlaceRecord[], map: object = {}) => ({ map: { title, kind: "hometown" as const, ...map }, lists: [list("food", "Food")], places });
const linked = (id: string, name: string): LinkedTripPlace => ({ place: place(id, ROME), list: { name, emoji: "pizza", color: "#fff" }, mine: true, shareNotes: false });

test("linked places join the trip, sharing a list with the same name", () => {
  const next = withTripPlaces(trip(), [linked("a", "food "), linked("b", "Bars"), linked("c", "Bars")]);
  assert.deepEqual(next.places.map((item) => [item.id, item.mapId, item.listId]), [["a", "trip", "own"], ["b", "trip", "linked:bars"], ["c", "trip", "linked:bars"]]);
  assert.equal(next.lists.length, 2);
  assert.deepEqual(ownLists(next.lists).map((item) => item.id), ["own"]);
  assert.equal(next.linksPlaces, true);
});

test("nothing changes when the server can't link places", () => {
  const before = trip();
  assert.equal(withTripPlaces(before, null), before);
});

test("offers places near every stop, not near the middle of the route", () => {
  const stops = [{ id: "1", name: "Rome", ...ROME }, { id: "2", name: "Milan", ...MILAN }];
  const found = savedNearTrip(trip(stops), [city("Rome", [place("a", ROME)]), city("Milan", [place("b", MILAN)]), city("Florence", [place("c", { lat: 43.7, lng: 10.8 })])]);
  assert.deepEqual(found.map((item) => [item.id, item.city]), [["b", "Milan"], ["a", "Rome"]]);
});

test("leaves out places already on the trip, old copies, other trips and repeats", () => {
  const stops = [{ id: "1", name: "Rome", ...ROME }];
  const copy = place("copy", ROME, { googlePlaceId: "g-a" });
  const found = savedNearTrip(trip(stops, [copy, place("b", ROME)]), [
    city("Everywhere", [place("again", ROME, { googlePlaceId: "g-d" })], { isEverywhere: true }),
    city("Rome", [place("a", ROME), place("b", ROME), place("d", ROME), place("e", ROME, { googlePlaceId: null })]),
    city("Old trip", [place("z", ROME)], { kind: "trip" }),
  ]);
  assert.deepEqual(found.map((item) => item.id), ["d", "e"]);
});

test("only other people's places on a trip can be kept", () => {
  const on = { linksPlaces: true };
  assert.equal(canKeep(on, { linked: { mine: false, shareNotes: false }, addedBy: null }, "me"), true);
  assert.equal(canKeep(on, { linked: { mine: true, shareNotes: false }, addedBy: "me" }, "me"), false);
  assert.equal(canKeep(on, { addedBy: "pal" }, "me"), true);
  assert.equal(canKeep(on, { addedBy: "me" }, "me"), false);
  assert.equal(canKeep(on, { addedBy: "pal" }, null), false);
  assert.equal(canKeep({}, { addedBy: "pal" }, "me"), false);
});

test("the warning names each trip once", () => {
  assert.equal(usedOnTripsText([], "place"), null);
  assert.equal(usedOnTripsText(["Rome"], "place"), "It will also come off your trip Rome.");
  assert.match(usedOnTripsText(["Rome", "Rome", "Oslo"], "map")!, /your trips Rome, Oslo, and/);
  assert.match(usedOnTripsText(["A", "B", "C", "D", "E"], "place")!, /A, B, C and 2 more/);
});

test("your copy of a place already on the trip is not offered again", () => {
  const theirs = place("theirs", ROME, { name: "Beach bar", googlePlaceId: null });
  const mine = place("mine", ROME, { name: "beach bar", googlePlaceId: null });
  const elsewhere = place("other", { lat: 41.95, lng: 12.5 }, { name: "Beach bar", googlePlaceId: null });
  const near = trip([{ city: "Rome", ...ROME }], [theirs]);
  assert.deepEqual(savedNearTrip(near, [city("Rome", [mine, elsewhere])]).map((item) => item.id), ["other"]);
});
