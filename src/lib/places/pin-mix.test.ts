import assert from "node:assert/strict";
import test from "node:test";

import { ICONS as SHARED_ICONS } from "@via-mx/shared/icons/catalog";
import { splitLayout } from "@via-mx/shared/icons/tile";
import { emptyFilters, legendFilterTag, visiblePlaces } from "@via-mx/shared/domain/filters";

import { VIA_MX_AI_GUIDE_MD } from "@/lib/ai/guide";
import { ICONS } from "@/lib/icons/catalog";
import { PIN_MIX_PROBLEM, pinMixFrom } from "@/lib/places/pin-mix";
import { normalizeIcon } from "@/lib/places/taxonomy";

const ADDED = [
  "family", "candle", "rain", "mountain", "burger", "whisky", "landmark", "gallery", "theatre", "cinema",
  "live-music", "church", "science", "festival", "swimming", "sports", "cycling", "boat", "garden", "sauna",
  "playground", "animals", "aquarium", "theme-park", "arcade", "workshop", "market", "dog-friendly", "budget", "sunset",
];

test("the app and the website share one icon catalogue", () => {
  assert.deepEqual(ICONS, SHARED_ICONS);
});

test("every added icon is accepted and listed in the guide", () => {
  assert.equal(ADDED.length, 30);
  for (const id of ADDED) {
    assert.equal(normalizeIcon(id), id);
    assert.ok(VIA_MX_AI_GUIDE_MD.includes(`\`${id}\``), `${id} is missing from the guide`);
  }
});

test("a mix is stored as the assistant's choice", () => {
  const { composition, problem } = pinMixFrom([{ key: "museum", weight: 4 }, { key: "family", weight: 4 }], " Hands-on for kids ");
  assert.equal(problem, null);
  assert.deepEqual(composition, {
    slices: [{ key: "museum", weight: 4 }, { key: "family", weight: 4 }],
    source: "ai",
    note: "Hands-on for kids",
  });
});

test("a bad mix is reported without throwing", () => {
  for (const slices of [[{ key: "museum", weight: 5 }], [{ key: "spaceship", weight: 8 }], [{ key: "museum", weight: 3.5 }, { key: "family", weight: 4.5 }]]) {
    assert.deepEqual(pinMixFrom(slices), { composition: null, problem: PIN_MIX_PROBLEM });
  }
  assert.deepEqual(pinMixFrom(undefined), { composition: null, problem: null });
});

test("the bigger slice gets the wider side of the pin", () => {
  const widths = (weights: number[]) => splitLayout(weights).sections.map((section) => section.width);
  const [lead, rest] = widths([6, 2]);
  assert.ok(lead > rest);
  const [left, right] = widths([4, 4]);
  assert.equal(left, right);
  assert.equal(widths([3, 3, 2]).length, 3);
});

test("the Kids icon filters kid-friendly places", () => {
  const place = (id: string, tags: string[]) => ({ id, listId: "l", name: id, icon: "museum", tags, composition: null, visited: false });
  const snapshot = { places: [place("museum", ["kid-friendly"]), place("bar", ["bar"])], stops: [] } as unknown as Parameters<typeof visiblePlaces>[0];
  const shown = visiblePlaces(snapshot, { ...emptyFilters, tags: [legendFilterTag("family")] });
  assert.deepEqual(shown.map((item) => item.id), ["museum"]);
});
