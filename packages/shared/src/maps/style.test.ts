import assert from "node:assert/strict";
import { test } from "node:test";

import { PALETTES } from "../theme/tokens.ts";
import { mapStyleForPalette, mapStyleJson } from "./style.ts";

const NAMES = ["lcd-sage", "lcd-backlit", "pixel-paper"] as const;

test("each palette's land colour is the palette's own map colour", () => {
  for (const name of NAMES) {
    const base = mapStyleForPalette(name).find((rule) => !rule.featureType && rule.elementType === "geometry");
    assert.equal(base?.stylers[0]?.color, PALETTES[name].map);
  }
});

test("every rule has a styler and every colour is a hex value", () => {
  for (const name of NAMES) {
    for (const rule of mapStyleForPalette(name)) {
      assert.ok(rule.stylers.length > 0);
      for (const styler of rule.stylers) {
        if ("color" in styler) assert.match(String(styler.color), /^#[0-9A-Fa-f]{6}$/);
      }
    }
  }
});

test("points of interest stay visible so they can still be tapped", () => {
  for (const name of NAMES) {
    const hidden = mapStyleForPalette(name).filter(
      (rule) => rule.featureType?.startsWith("poi") && rule.stylers.some((s) => s.visibility === "off"),
    );
    assert.equal(hidden.length, 0);
  }
});

test("the three palettes produce different maps", () => {
  const json = NAMES.map((name) => mapStyleJson(name));
  assert.equal(new Set(json).size, 3);
  for (const text of json) assert.ok(Array.isArray(JSON.parse(text)));
});
