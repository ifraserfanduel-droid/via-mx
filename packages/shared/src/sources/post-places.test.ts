import assert from "node:assert/strict";
import { test } from "node:test";

import { readPostText } from "./post-places";

const names = (text: string) => readPostText(text).places.map((place) => place.name);

test("reads every pinned place, with its street", () => {
  const post = readPostText("3 cafes to visit in Edinburgh 🏰 lovely spots ☕️ 📍Milkman, Cockburn St 📍Wellington Coffee, George St 📍Burr & Co, George St #edinburgh #cafe");
  assert.deepEqual(post.places.map((place) => place.name), ["Milkman", "Wellington Coffee", "Burr & Co"]);
  assert.equal(post.places[0].hint, "Cockburn St");
  assert.equal(post.area, "Edinburgh");
});

test("a pin that only names the city is not a place", () => {
  assert.deepEqual(names("Brunch in Edinburgh\n📍 Edinburgh"), []);
});

test("reads numbered and bulleted lists", () => {
  assert.deepEqual(names("Tapas in Seville\n1. El Rinconcillo - oldest bar\n2) Bodega Santa Cruz\n3️⃣ Casa Morales"), ["El Rinconcillo", "Bodega Santa Cruz", "Casa Morales"]);
});

test("reads a place named in a sentence", () => {
  assert.deepEqual(names("the best vegan burrito at Burrito Amor #tulum"), ["Burrito Amor"]);
});

test("reads names separated by commas", () => {
  assert.deepEqual(names("Scran & Scallie, Contini, The Palmerston"), ["Scran & Scallie", "Contini", "The Palmerston"]);
});

test("ignores the app's own words in a screenshot", () => {
  const post = readPostText("Following For You\n12:41\n@emilyinscotland\nThe Milkman\nsuch a lovely spot for a rainy day\n1,204\nAdd comment...\nInbox\nProfile");
  assert.deepEqual(post.places, [{ name: "The Milkman", hint: null, clear: false }]);
});

test("keeps the link, and finds nothing in a link alone", () => {
  assert.deepEqual(readPostText("https://vm.tiktok.com/ZMabc123/"), { link: "https://vm.tiktok.com/ZMabc123/", area: null, places: [] });
});

test("takes a short typed line as the place name", () => {
  assert.deepEqual(names("milkman edinburgh"), ["milkman edinburgh"]);
  assert.deepEqual(names("https://vm.tiktok.com/ZMabc123/\nmilkman"), ["milkman"]);
});

test("never returns more than ten places", () => {
  assert.equal(names(Array.from({ length: 14 }, (_, index) => `📍Cafe ${index}`).join(" ")).length, 10);
});
