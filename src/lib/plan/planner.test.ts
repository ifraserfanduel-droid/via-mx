import assert from "node:assert/strict";
import test from "node:test";

import type { PlanProposalResult } from "@/lib/domain/types";

import { assertProposalPlaces, bestSlot, buildProposal, hoursFor, meetsDiet, slotFit, swapOptions, type PlannerDay, type PlannerPlace } from "@/lib/plan/planner";

const WEDNESDAY = "2026-12-16";
const THURSDAY = "2026-12-17";

function place(partial: Partial<PlannerPlace> & Pick<PlannerPlace, "id" | "name" | "lat" | "lng" | "tags">): PlannerPlace {
  return {
    icon: null,
    listName: null,
    rating: 4.5,
    userRatingsTotal: 100,
    priceLevel: 2,
    weekdayHours: ["Wednesday: 8:00 AM – 10:00 PM", "Thursday: 8:00 AM – 10:00 PM"],
    isFavorite: false,
    visited: false,
    independentSources: 0,
    sourceBadge: null,
    ...partial,
  };
}

function day(partial: Partial<PlannerDay> & Pick<PlannerDay, "id" | "dayNumber">): PlannerDay {
  return {
    date: WEDNESDAY,
    dayStart: "08:30",
    dayEnd: "22:00",
    base: { lat: 20.21, lng: -87.46, name: "Hotel" },
    locked: [],
    currentPlaceIds: [],
    ...partial,
  };
}

const town = { lat: 20.211, lng: -87.46 };
const beach = { lat: 20.13, lng: -87.46 };

test("a sight at coffee time stays a morning slot", () => {
  assert.equal(bestSlot({ name: "Tulum Archaeological Zone", tags: ["ruins", "historic"], icon: "museum" }, "09:00"), "morning");
  assert.equal(bestSlot({ name: "Ki'bok", tags: ["coffee"], icon: "coffee" }, "09:30"), "coffee");
});

test("slot fit and diet distinguish meals from sights", () => {
  const coffee = place({ id: "c", name: "Ki'bok", ...town, tags: ["coffee", "cafe"], icon: "coffee" });
  const vegan = place({ id: "v", name: "Raw Love", ...town, tags: ["vegan", "lunch"], icon: "vegan" });
  const museum = place({ id: "m", name: "Ruins", ...town, tags: ["museum", "sight"], icon: "museum" });
  assert.ok(slotFit(coffee, "coffee") > 0);
  assert.equal(slotFit(coffee, "dinner"), 0);
  assert.equal(meetsDiet(vegan, ["Vegan"]), true);
  assert.equal(meetsDiet(museum, ["Vegan"]), false);
  assert.equal(meetsDiet(coffee, []), true);
});

test("a place closed that day is not scheduled, and unknown hours still can be", () => {
  const closed = place({
    id: "closed",
    name: "Wednesday shut",
    ...town,
    tags: ["museum", "sight"],
    weekdayHours: ["Wednesday: Closed", "Thursday: 9:00 AM – 5:00 PM"],
  });
  const unknown = place({
    id: "unknown",
    name: "Hours missing",
    ...town,
    tags: ["museum", "sight"],
    weekdayHours: [],
  });
  assert.equal(hoursFor(closed, WEDNESDAY, "morning"), "closed");
  assert.equal(hoursFor(unknown, WEDNESDAY, "morning"), "unknown");
  const proposal = buildProposal({
    days: [day({ id: "d1", dayNumber: 1, date: WEDNESDAY })],
    places: [
      closed,
      unknown,
      place({ id: "coffee", name: "Coffee", ...town, tags: ["coffee"] }),
      place({ id: "lunch", name: "Lunch", ...town, tags: ["lunch", "restaurant"] }),
      place({ id: "dinner", name: "Dinner", ...town, tags: ["dinner", "restaurant"] }),
    ],
    settings: { pace: "Balanced", mustSeePlaceIds: ["closed"] },
  });
  const ids = proposal.days[0].stops.map((stop) => stop.placeId);
  assert.equal(ids.includes("closed"), false);
  assert.equal(ids.includes("unknown"), true);
  assert.equal(proposal.unplaced.some((item) => item.placeId === "closed"), true);
});

test("each day clusters around its own base", () => {
  const proposal = buildProposal({
    days: [
      day({ id: "town", dayNumber: 1, date: WEDNESDAY, base: { ...town, name: "Town hotel" } }),
      day({ id: "beach", dayNumber: 2, date: THURSDAY, base: { ...beach, name: "Beach hotel" } }),
    ],
    places: [
      place({ id: "t-coffee", name: "Town coffee", ...town, tags: ["coffee"] }),
      place({ id: "t-sight", name: "Town ruins", ...town, tags: ["museum", "sight"] }),
      place({ id: "t-lunch", name: "Town lunch", ...town, tags: ["lunch", "restaurant"] }),
      place({ id: "t-dinner", name: "Town dinner", ...town, tags: ["dinner", "restaurant"] }),
      place({ id: "b-coffee", name: "Beach coffee", ...beach, tags: ["coffee"] }),
      place({ id: "b-sight", name: "Beach ruins", ...beach, tags: ["museum", "sight"] }),
      place({ id: "b-lunch", name: "Beach lunch", ...beach, tags: ["lunch", "restaurant"] }),
      place({ id: "b-afternoon", name: "Beach club", ...beach, tags: ["beach"] }),
      place({ id: "b-dinner", name: "Beach dinner", ...beach, tags: ["dinner", "restaurant"] }),
    ],
    settings: { pace: "Balanced" },
  });
  const townStops = proposal.days[0].stops.map((stop) => stop.placeId);
  const beachStops = proposal.days[1].stops.map((stop) => stop.placeId);
  assert.ok(townStops.every((id) => id?.startsWith("t-")));
  assert.ok(beachStops.every((id) => id?.startsWith("b-")));
  assert.ok(beachStops.includes("b-afternoon"));
});

test("locked stops stay on their day and in their slot", () => {
  const lunch = place({ id: "locked-lunch", name: "Burrito Amor", ...town, tags: ["lunch", "restaurant"] });
  const proposal = buildProposal({
    days: [
      day({
        id: "d1",
        dayNumber: 1,
        locked: [{ placeId: lunch.id, slot: "lunch", sortOrder: 1, durationMin: 60, timeLabel: "13:00" }],
        currentPlaceIds: [lunch.id],
      }),
    ],
    places: [
      lunch,
      place({ id: "other-lunch", name: "Other lunch", ...town, tags: ["lunch", "restaurant"], rating: 5, userRatingsTotal: 5000 }),
      place({ id: "coffee", name: "Coffee", ...town, tags: ["coffee"] }),
      place({ id: "sight", name: "Ruins", ...town, tags: ["museum"] }),
      place({ id: "afternoon", name: "Beach", ...town, tags: ["beach"] }),
      place({ id: "dinner", name: "Dinner", ...town, tags: ["dinner", "restaurant"] }),
    ],
    settings: { pace: "Balanced" },
    dayIds: ["d1"],
  });
  const lunchStop = proposal.days[0].stops.find((stop) => stop.slot === "lunch");
  assert.equal(lunchStop?.placeId, "locked-lunch");
  assert.equal(lunchStop?.locked, true);
  assert.equal(proposal.days[0].removedPlaceIds.includes("locked-lunch"), false);
});

test("pace changes how many stops a full day gets", () => {
  const places = [
    place({ id: "breakfast", name: "Breakfast", ...town, tags: ["breakfast", "cafe"] }),
    place({ id: "coffee", name: "Coffee", ...town, tags: ["coffee"] }),
    place({ id: "sight", name: "Ruins", ...town, tags: ["museum"] }),
    place({ id: "lunch", name: "Lunch", ...town, tags: ["lunch"] }),
    place({ id: "afternoon", name: "Beach", ...town, tags: ["beach"] }),
    place({ id: "dinner", name: "Dinner", ...town, tags: ["dinner"] }),
    place({ id: "evening", name: "Mezcal", ...town, tags: ["mezcal", "bar"] }),
  ];
  const relaxed = buildProposal({ days: [day({ id: "d", dayNumber: 1 })], places, settings: { pace: "Relaxed" } });
  const packed = buildProposal({ days: [day({ id: "d", dayNumber: 1 })], places, settings: { pace: "Packed" } });
  assert.equal(relaxed.days[0].stops.length, 4);
  assert.equal(packed.days[0].stops.length, 7);
});

test("vegan meals reject a place with no vegan option", () => {
  const proposal = buildProposal({
    days: [day({ id: "d", dayNumber: 1 })],
    places: [
      place({ id: "coffee", name: "Coffee", ...town, tags: ["coffee"] }),
      place({ id: "sight", name: "Ruins", ...town, tags: ["museum"] }),
      place({ id: "meat", name: "Steak house", ...town, tags: ["lunch", "dinner", "restaurant"] }),
      place({ id: "vegan", name: "Raw Love", ...town, tags: ["vegan", "lunch", "dinner"] }),
      place({ id: "afternoon", name: "Beach", ...town, tags: ["beach"] }),
    ],
    settings: { pace: "Balanced", dietary: ["Vegan"] },
  });
  const meals = proposal.days[0].stops.filter((stop) => stop.slot === "lunch" || stop.slot === "dinner");
  assert.ok(meals.every((stop) => stop.placeId === "vegan"));
});

test("independent sources raise a tie, and the setting can turn that off", () => {
  const quiet = place({ id: "aaa", name: "Aaa Coffee", ...town, tags: ["coffee"], independentSources: 0 });
  const seen = place({
    id: "zzz",
    name: "Zed Coffee",
    ...town,
    tags: ["coffee"],
    independentSources: 3,
    sourceBadge: "Seen on TikTok",
  });
  const ranked = buildProposal({
    days: [day({ id: "d", dayNumber: 1 })],
    places: [quiet, seen],
    settings: { pace: "Relaxed", rankBySources: true },
  });
  const plain = buildProposal({
    days: [day({ id: "d", dayNumber: 1 })],
    places: [quiet, seen],
    settings: { pace: "Relaxed", rankBySources: false },
  });
  assert.equal(ranked.days[0].stops.find((stop) => stop.slot === "coffee")?.placeId, "zzz");
  assert.equal(ranked.days[0].stops.find((stop) => stop.slot === "coffee")?.sourceBadge, "Seen on TikTok");
  assert.equal(plain.days[0].stops.find((stop) => stop.slot === "coffee")?.placeId, "aaa");
});

test("a short day can take a suggested place, which is not treated as already saved", () => {
  const proposal = buildProposal({
    days: [day({ id: "d", dayNumber: 1 })],
    places: [place({ id: "coffee", name: "Coffee", ...town, tags: ["coffee"] })],
    suggestions: [
      {
        googlePlaceId: "google-lunch",
        name: "Suggested tacos",
        ...town,
        address: null,
        rating: 4.6,
        userRatingsTotal: 80,
        priceLevel: 1,
        weekdayHours: ["Wednesday: 8:00 AM – 10:00 PM"],
        tags: ["lunch", "tacos"],
        primaryType: "restaurant",
        independentSources: 0,
        sourceBadge: null,
      },
    ],
    settings: { pace: "Balanced" },
  });
  const suggested = proposal.days[0].stops.find((stop) => stop.suggested);
  assert.equal(suggested?.suggestion?.googlePlaceId, "google-lunch");
  assert.equal(suggested?.placeId, null);
  assertProposalPlaces(proposal, new Set(["coffee"]));
});

test("an id that is not saved on the map is rejected", () => {
  const bad: PlanProposalResult = {
    summary: "",
    notices: [],
    unplaced: [],
    swap: null,
    days: [
      {
        dayId: "d",
        dayNumber: 1,
        date: WEDNESDAY,
        removedPlaceIds: [],
        note: null,
        openSlots: [],
        stops: [
          {
            placeId: "not-on-the-map",
            suggestion: null,
            name: "Invented",
            slot: "lunch",
            durationMin: 60,
            reason: "",
            locked: false,
            suggested: false,
            sourceBadge: null,
            plannedStart: "13:00",
            hoursStatus: "unknown",
          },
        ],
      },
    ],
  };
  assert.throws(() => assertProposalPlaces(bad, new Set(["coffee"])), /not a place saved on this map/);
});

test("swap offers nearby alternatives that fit the same slot", () => {
  const current = place({ id: "lunch", name: "Burrito Amor", ...town, tags: ["lunch"] });
  const near = place({ id: "near", name: "Taqueria", lat: 20.212, lng: -87.461, tags: ["lunch", "tacos"], sourceBadge: "Seen on TikTok" });
  const far = place({ id: "far", name: "Far lunch", lat: 21.5, lng: -87.46, tags: ["lunch"] });
  const bar = place({ id: "bar", name: "Mezcal", ...town, tags: ["mezcal", "bar"] });
  const options = swapOptions({
    day: day({ id: "d", dayNumber: 1 }),
    slot: "lunch",
    current,
    places: [current, near, far, bar],
    settings: { pace: "Balanced", rankBySources: true },
  });
  assert.ok(options.length >= 1 && options.length <= 5);
  assert.equal(options[0].placeId, "near");
  assert.equal(options.some((item) => item.placeId === "bar"), false);
  assert.equal(options[0].sourceBadge, "Seen on TikTok");
});
