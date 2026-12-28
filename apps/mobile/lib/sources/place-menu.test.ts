import assert from "node:assert/strict";
import { test } from "node:test";

import { menuForPlace, menuPrompt, servesFood } from "./place-menu.ts";

const note = (body: string, createdAt = "2026-01-01") => ({ placeId: "p", body, createdAt });
const source = (url: string | null, snippet: string | null = null, title = "Menu") => ({
  placeId: "p", title, url, snippet, createdAt: "2026-01-01",
});

test("the newest menu note is shown with its link", () => {
  const notes = [note("Menu:\nOld pie - £5"), note("Menu:\nPie - £9", "2026-02-01"), note("Great menu here", "2026-03-01")];
  assert.deepEqual(menuForPlace("p", notes, [source("https://a.test/menu")]), { url: "https://a.test/menu", text: "Pie - £9" });
});

test("a menu link on its own is enough, and other places or sources are ignored", () => {
  assert.deepEqual(menuForPlace("p", [], [source("https://a.test/menu", "Pie £9")]), { url: "https://a.test/menu", text: "Pie £9" });
  assert.equal(menuForPlace("p", [], [source("https://a.test", null, "Review")]), null);
  assert.equal(menuForPlace("other", [note("Menu:\nPie")], [source("https://a.test/menu")]), null);
});

test("a link that is not a web page is never offered", () => {
  assert.equal(menuForPlace("p", [], [source("javascript:alert(1)"), source("tel:123")]), null);
});

test("only food and drink places can ask for a menu", () => {
  assert.equal(servesFood({ tags: ["italian"] }), true);
  assert.equal(servesFood({ tags: ["iconic", "hidden-gem"] }), false);
});

test("the request names the saved place so it is not added twice", () => {
  const prompt = menuPrompt({ id: "abc", name: "Pizzarium", address: null }, "Rome");
  assert.match(prompt, /place_id abc/);
  assert.match(prompt, /my map "Rome"/);
  assert.ok(!prompt.includes("\n"));
});
