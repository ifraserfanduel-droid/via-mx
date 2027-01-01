import assert from "node:assert/strict";
import { test } from "node:test";

import type { PlaceSearchResult } from "@/lib/domain/types";

import { cidFromUrl, judgeMatch, parseCsv, readSavedFile, type SavedRow } from "./google-lists";

const LINK = "https://www.google.com/maps/place/Cafe/data=!4m2!3m1!1s0x4887c7:0x1f";
const EDINBURGH = { lat: 55.9533, lng: -3.1883 };

function result(name: string, cid: string, at = EDINBURGH): PlaceSearchResult {
  return {
    googlePlaceId: `id-${cid}`, name, address: null, ...at, rating: null, userRatingsTotal: null, priceLevel: null, weekdayHours: [],
    openNow: null, website: null, phone: null, googleMapsUrl: `https://maps.google.com/?cid=${cid}`, types: [], source: "google",
  };
}

function row(patch: Partial<SavedRow> = {}): SavedRow {
  return { name: "Café Royal", note: null, url: LINK, cid: "31", position: null, ...patch };
}

test("reads quoted cells with commas, quotes and line breaks", () => {
  assert.deepEqual(parseCsv('\uFEFFa,"b, ""c""\nd"\r\n\r\ne,f'), [["a", 'b, "c"\nd'], ["e", "f"]]);
});

test("reads Google's number from both kinds of link", () => {
  assert.equal(cidFromUrl(LINK), "31");
  assert.equal(cidFromUrl("https://maps.google.com/?cid=31&hl=en"), "31");
  assert.equal(cidFromUrl("https://www.google.com/maps/place/x/data=!1s0x0:0xffffffffffffffff"), "18446744073709551615");
  assert.equal(cidFromUrl("https://example.com"), null);
});

test("a file is a list named after it, with notes and comments", () => {
  const list = readSavedFile("Want to go.csv", `Title,Note,URL,Tags,Comment\n,,,,\n"Café, Royal",Oysters,${LINK},,Book ahead\n"Café, Royal",Oysters,${LINK},,\n`);
  assert.equal(list.name, "Want to go");
  assert.deepEqual(list.rows, [{ name: "Café, Royal", note: "Oysters\nBook ahead", url: LINK, cid: "31", position: null }]);
});

test("reads files with headers in another language", () => {
  const list = readSavedFile("Favoritos.csv", `Título,Nota,URL\nBar,Bueno,${LINK}\n`);
  assert.deepEqual(list.rows.map((item) => [item.name, item.note]), [["Bar", "Bueno"]]);
  assert.equal(readSavedFile("x.csv", `Titre,Note perso,Lien\nBar,Bon,${LINK}\n`).rows[0].note, "Bon");
});

test("keeps a dropped pin that has no name", () => {
  assert.deepEqual(readSavedFile("Pins.csv", "Title,Note,URL\n,,\"https://www.google.com/maps/search/55.95,-3.18\"\n").rows[0], {
    name: "Dropped pin", note: null, url: "https://www.google.com/maps/search/55.95,-3.18", cid: null, position: { lat: 55.95, lng: -3.18 },
  });
});

test("reads starred places with their positions", () => {
  const text = JSON.stringify({ features: [{ geometry: { coordinates: [-3.18, 55.95] }, properties: { google_maps_url: "http://maps.google.com/?cid=31", location: { name: "Bar" } } }] });
  const [starred] = readSavedFile("Saved Places.json", text).rows;
  assert.deepEqual([starred.name, starred.cid, starred.position], ["Bar", "31", { lat: 55.95, lng: -3.18 }]);
});

test("a file without any links has no places", () => {
  assert.deepEqual(readSavedFile("notes.csv", "a,b\nc,d").rows, []);
});

test("Google's number settles a match, even under another name", () => {
  const match = judgeMatch(row(), [result("Cafe Royal", "9"), result("The Royal", "31")], EDINBURGH);
  assert.deepEqual([match.status, match.options[0].name], ["matched", "The Royal"]);
});

test("the same name with another number is never matched by itself", () => {
  assert.equal(judgeMatch(row(), [result("Cafe Royal", "9")], EDINBURGH).status, "check");
});

test("without a number, the name and area must both agree", () => {
  const plain = row({ cid: null });
  assert.equal(judgeMatch(plain, [result("Cafe Royal", "9")], EDINBURGH).status, "matched");
  assert.equal(judgeMatch(plain, [result("Cafe Royal", "9"), result("Café Royal", "10")], EDINBURGH).status, "check");
  assert.equal(judgeMatch(plain, [result("Royal Oak", "9")], EDINBURGH).status, "check");
});

test("a place in another city is left for the person to check", () => {
  const match = judgeMatch(row(), [result("Cafe Royal", "31", { lat: 51.5, lng: -0.12 })], EDINBURGH);
  assert.deepEqual([match.status, match.reason], ["check", "Far from this map"]);
});

test("nothing found is reported as missing", () => {
  assert.equal(judgeMatch(row(), [], EDINBURGH).status, "missing");
});
