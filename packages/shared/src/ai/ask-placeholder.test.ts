import assert from "node:assert/strict";
import test from "node:test";

import { askPlaceholder } from "./ask-placeholder";

const city = { destination: "Edinburgh", title: "My Edinburgh", kind: "guide" as const, startDate: null, endDate: null };
const at = (hour: number) => new Date(2027, 0, 2, hour, 30);

test("asks about the time of day", () => {
  const expected: [number, string][] = [[5, "this morning"], [11, "this morning"], [12, "this afternoon"], [16, "this afternoon"], [17, "this evening"], [19, "this evening"], [20, "tonight"], [2, "tonight"]];
  for (const [hour, part] of expected) assert.equal(askPlaceholder(city, at(hour)), `What do you want to do in Edinburgh ${part}?`);
});

test("only mentions the time of day on a trip that is on today", () => {
  const trip = { ...city, destination: "Rome", kind: "trip" as const };
  assert.equal(askPlaceholder({ ...trip, startDate: "2027-01-01", endDate: "2027-01-03" }, at(21)), "What do you want to do in Rome tonight?");
  assert.equal(askPlaceholder({ ...trip, startDate: "2027-03-01", endDate: "2027-03-05" }, at(21)), "What do you want to do in Rome?");
  assert.equal(askPlaceholder(trip, at(9)), "What do you want to do in Rome?");
});

test("keeps just the city from a longer name", () => {
  assert.equal(askPlaceholder({ ...city, destination: "Edinburgh, Scotland" }, at(21)), "What do you want to do in Edinburgh tonight?");
});

test("falls back to the map name, and leaves the place out of Everywhere", () => {
  assert.equal(askPlaceholder({ ...city, destination: " " }, at(9)), "What do you want to do in My Edinburgh this morning?");
  assert.equal(askPlaceholder({ ...city, isEverywhere: true }, at(9)), "What do you want to do this morning?");
});
