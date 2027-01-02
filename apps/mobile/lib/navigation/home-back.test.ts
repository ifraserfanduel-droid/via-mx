import assert from "node:assert/strict";
import test from "node:test";

import { planHomeBackPress } from "./home-back.ts";

const base = {
  aiBrowserOpen: false,
  pasteLinkOpen: false,
  addFromMapOpen: false,
  addPlaceOpen: false,
  selectedPersonId: null,
  connectOpen: false,
  peopleOpen: false,
  tasteOpen: false,
  tripOpen: false,
  mapListOpen: false,
  filterSheetOpen: false,
  mapMenuOpen: false,
  mapKeyOpen: false,
  selectedPlaceId: null,
  sheetIndex: 0,
};

test("planHomeBackPress closes in-app AI browser first", () => {
  assert.equal(planHomeBackPress({ ...base, aiBrowserOpen: true, peopleOpen: true }).action, "closeAiBrowser");
});

test("planHomeBackPress prefers topmost overlay", () => {
  assert.equal(planHomeBackPress({ ...base, connectOpen: true, peopleOpen: true }).action, "closeConnectAi");
  assert.equal(planHomeBackPress({ ...base, pasteLinkOpen: true, addPlaceOpen: true }).action, "closePasteLink");
});

test("planHomeBackPress collapses sheet when nothing else is open", () => {
  assert.equal(planHomeBackPress({ ...base, sheetIndex: 1 }).action, "collapseBottomSheet");
  assert.equal(planHomeBackPress({ ...base, sheetIndex: 1, selectedPlaceId: "p1" }).action, "closePlaceCard");
});

test("planHomeBackPress closes the map menu before anything under it", () => {
  assert.equal(planHomeBackPress({ ...base, mapMenuOpen: true, selectedPlaceId: "p1" }).action, "closeMapMenu");
  assert.equal(planHomeBackPress({ ...base, mapMenuOpen: true, peopleOpen: true }).action, "closePeople");
});

test("planHomeBackPress closes the map key instead of leaving the app", () => {
  assert.equal(planHomeBackPress({ ...base, mapKeyOpen: true }).action, "closeMapKey");
  assert.equal(planHomeBackPress({ ...base, mapKeyOpen: true, selectedPlaceId: "p1" }).action, "closeMapKey");
});

test("planHomeBackPress yields when idle", () => {
  assert.equal(planHomeBackPress(base).handled, false);
});

test("planHomeBackPress closes Plan a trip modal", () => {
  const result = planHomeBackPress({ ...base, tripOpen: true });
  assert.equal(result.handled, true);
  if (result.handled) assert.equal(result.action, "closeTrip");
});