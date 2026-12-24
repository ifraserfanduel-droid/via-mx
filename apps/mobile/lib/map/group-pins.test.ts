import assert from "node:assert/strict";
import { test } from "node:test";

import { fanPosition, GROUP_RADIUS, groupPins, regionToSplit } from "./group-pins.ts";

const size = { width: 400, height: 800 };
const region = { latitudeDelta: 0.08, longitudeDelta: 0.04 };
const PX = 0.0001;
const pin = (id: string, x: number, y: number) => ({ id, lat: y * PX, lng: x * PX });
const none = new Set<string>();

test("pins join by their real distance on a tall screen, the same in both directions", () => {
  assert.equal(groupPins([pin("a", 0, 0), pin("b", 0, 45)], region, size, none).length, 2);
  assert.equal(groupPins([pin("a", 0, 0), pin("b", 45, 0)], region, size, none).length, 2);
  assert.equal(groupPins([pin("a", 0, 0), pin("b", 0, 30)], region, size, none).length, 1);
});

test("no two groups are left overlapping, whatever order the pins arrive in", () => {
  const pins = Array.from({ length: 60 }, (_, i) => pin(`p${i}`, (i * 37) % 300, (i * 53) % 500));
  const groups = groupPins(pins, region, size, none);
  for (const a of groups) {
    for (const b of groups) {
      if (a !== b) assert.ok(Math.hypot(a.lat - b.lat, a.lng - b.lng) / PX > GROUP_RADIUS);
    }
  }
  assert.equal(groups.flatMap((group) => group.members).length, 60);
});

test("a selected pin or trip stop never joins a group", () => {
  const groups = groupPins([pin("a", 0, 0), pin("b", 1, 1), pin("c", 2, 2)], region, size, new Set(["b"]));
  assert.deepEqual(groups.map((group) => group.members.length).sort(), [1, 2]);
});

test("tapping a group zooms until its pins come apart", () => {
  const members = [pin("a", 0, 0), pin("b", 20, 20)];
  const next = regionToSplit(members, region)!;
  assert.ok(next.latitudeDelta <= region.latitudeDelta / 2);
  assert.equal(groupPins(members, next, size, none).length, 2);
});

test("places at one address fan out instead, without touching", () => {
  const members = [pin("a", 0, 0), pin("b", 0, 0), pin("c", 0, 0)];
  assert.equal(regionToSplit(members, region), null);
  const spots = members.map((_, index) => fanPosition({ lat: 0, lng: 0 }, index, 3, region, size));
  assert.ok(Math.hypot(spots[0]!.latitude - spots[1]!.latitude, spots[0]!.longitude - spots[1]!.longitude) / PX > 44);
});
