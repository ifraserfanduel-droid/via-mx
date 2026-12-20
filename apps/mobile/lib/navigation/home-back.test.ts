import assert from "node:assert/strict";
import test from "node:test";

import { planHomeBackPress } from "./home-back.ts";

const base = {
  aiBrowserOpen: false,
  pasteLinkOpen: false,
  addFromMapOpen: false,
  addPlaceOpen: false,
  selectedPersonId: null,
  askOpen: false,
  connectOpen: false,
  peopleOpen: false,
  tasteOpen: false,
  tripOpen: false,
  mapSwitcherOpen: false,
  filterSheetOpen: false,
  selectedPlaceId: null,
  sheetIndex: 0,
};

test("planHomeBackPress closes in-app AI browser first", () => {
  assert.equal(planHomeBackPress({ ...base, aiBrowserOpen: true, askOpen: true }).action, "closeAiBrowser");
});

test("planHomeBackPress prefers topmost overlay", () => {
  assert.equal(planHomeBackPress({ ...base, askOpen: true, peopleOpen: true }).action, "closeAskAi");
  assert.equal(planHomeBackPress({ ...base, pasteLinkOpen: true, addPlaceOpen: true }).action, "closePasteLink");
});

test("planHomeBackPress collapses sheet when nothing else is open", () => {
  assert.equal(planHomeBackPress({ ...base, sheetIndex: 1 }).action, "collapseBottomSheet");
  assert.equal(planHomeBackPress({ ...base, sheetIndex: 1, selectedPlaceId: "p1" }).action, "closePlaceCard");
});

test("planHomeBackPress yields when idle", () => {
  assert.equal(planHomeBackPress(base).handled, false);
});

test("planHomeBackPress closes Plan a trip modal", () => {
  const result = planHomeBackPress({ ...base, tripOpen: true });
  assert.equal(result.handled, true);
  if (result.handled) assert.equal(result.action, "closeTrip");
});