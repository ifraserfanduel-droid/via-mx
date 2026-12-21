import assert from "node:assert/strict";
import { test } from "node:test";

import { PALETTES } from "./tokens.ts";

const AA = 4.5;
const BODY = 7;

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

for (const [name, t] of Object.entries(PALETTES)) {
  test(`${name} text is readable on every background it is used on`, () => {
    for (const ground of [t.bg, t.surface, t.map]) {
      assert.ok(contrast(t.text, ground) >= BODY, `text on ${ground}: ${contrast(t.text, ground)}`);
      for (const ink of [t.muted, t.accent, t.rose]) {
        assert.ok(contrast(ink, ground) >= AA, `${ink} on ${ground}: ${contrast(ink, ground)}`);
      }
    }
    assert.ok(contrast(t.accentInk, t.accent) >= AA, "accentInk on accent");
  });
}

test("each palette has its own accent", () => {
  assert.equal(new Set(Object.values(PALETTES).map((t) => t.accent)).size, 3);
});
