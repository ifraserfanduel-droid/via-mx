import assert from "node:assert/strict";
import { test } from "node:test";

import { MAP_COLOURS, mapStyleForPalette, mapStyleJson } from "./style.ts";

const NAMES = ["lcd-sage", "lcd-backlit", "pixel-paper"] as const;

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

test("map detail stands out instead of washing into the land", () => {
  for (const name of NAMES) {
    const c = MAP_COLOURS[name];
    assert.ok(contrast(c.water, c.land) >= 1.6, `${name} water ${contrast(c.water, c.land)}`);
    assert.ok(contrast(c.park, c.land) >= 1.35, `${name} park ${contrast(c.park, c.land)}`);
    assert.ok(contrast(c.road, c.roadEdge) >= 2.4, `${name} road ${contrast(c.road, c.roadEdge)}`);
    for (const ground of [c.land, c.built, c.park, c.halo]) {
      assert.ok(contrast(c.label, ground) >= 7, `${name} label on ${ground} ${contrast(c.label, ground)}`);
    }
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
