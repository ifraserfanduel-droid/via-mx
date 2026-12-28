import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyTaste, normalizeTaste } from "./model";
import { suggestTaste } from "./suggestions";

const pub = (name: string) => ({ name, icon: "pub", tags: ["pub", "vegan"] });
const three = [pub("Bow Bar"), pub("Sheep Heid"), pub("Kay's")];

test("three visits suggest a taste, keeping what the profile already has", () => {
  const [first, ...rest] = suggestTaste(three, { ...emptyTaste(), drinkVibe: ["Wine bars"] });
  assert.equal(rest.length, 0);
  assert.deepEqual(first.if_yes, { drink_vibe: ["Wine bars", "Pubs & craft beer"] });
  assert.match(first.because, /Bow Bar/);
});

test("nothing is suggested from too few places, or the same place twice", () => {
  assert.deepEqual(suggestTaste(three.slice(1), emptyTaste()), []);
  assert.deepEqual(suggestTaste([pub("A"), pub("A"), pub("B")], emptyTaste()), []);
});

test("a taste they have or turned down is not raised again", () => {
  assert.deepEqual(suggestTaste(three, { ...emptyTaste(), drinkVibe: ["Pubs & craft beer"] }), []);
  const declined = normalizeTaste({ declinedSuggestions: ["drinkVibe:Pubs & craft beer"] });
  assert.deepEqual(suggestTaste(three, declined), []);
});
