import assert from "node:assert/strict";
import test from "node:test";

import { distanceLabel, sameWayBack, wayBack } from "./way-back.ts";

const edinburgh = { latitude: 55.95, longitude: -3.19, latitudeDelta: 0.1, longitudeDelta: 0.1 };

test("nothing is offered while you can see yourself", () => {
  assert.equal(wayBack({ lat: 55.95, lng: -3.19 }, edinburgh), null);
  assert.equal(wayBack({ lat: 55.98, lng: -3.16 }, edinburgh), null);
});

test("being hidden behind the sheet or the header counts as out of sight", () => {
  const low = { lat: 55.91, lng: -3.19 };
  assert.equal(wayBack(low, edinburgh), null);
  assert.equal(wayBack(low, edinburgh, { bottom: 0.2 })?.kind, "away");
  assert.equal(wayBack({ lat: 55.995, lng: -3.19 }, edinburgh, { top: 0.1 })?.kind, "away");
});

test("the arrow points to you and turns with the map", () => {
  const turn = (me: { lat: number; lng: number }, heading = 0) => {
    const way = wayBack(me, edinburgh, {}, heading);
    return way?.kind === "away" ? way.turn : null;
  };
  assert.equal(turn({ lat: 57, lng: -3.19 }), 0);
  assert.equal(turn({ lat: 55.95, lng: -2 }), 90);
  assert.equal(turn({ lat: 54, lng: -3.19 }), 180);
  assert.equal(turn({ lat: 55.95, lng: -5 }), 270);
  assert.equal(turn({ lat: 55.95, lng: -2 }, 90), 0);
});

test("it points the short way across the date line", () => {
  const fiji = { latitude: -17, longitude: 179.5, latitudeDelta: 0.5, longitudeDelta: 0.5 };
  const way = wayBack({ lat: -17, lng: -179 }, fiji);
  assert.ok(way?.kind === "away" && way.turn === 90);
});

test("distances are short and easy to read", () => {
  assert.equal(distanceLabel(0.01), "50 m");
  assert.equal(distanceLabel(0.43), "450 m");
  assert.equal(distanceLabel(0.99), "1 km");
  assert.equal(distanceLabel(2.04), "2 km");
  assert.equal(distanceLabel(2.36), "2.4 km");
  assert.equal(distanceLabel(8871.4), "8,871 km");
});

test("small changes that look the same are not redrawn", () => {
  assert.ok(sameWayBack(null, null));
  assert.ok(!sameWayBack(null, { kind: "find" }));
  assert.ok(sameWayBack({ kind: "away", turn: 5, distance: "2 km" }, { kind: "away", turn: 5, distance: "2 km" }));
  assert.ok(!sameWayBack({ kind: "away", turn: 5, distance: "2 km" }, { kind: "away", turn: 10, distance: "2 km" }));
});
