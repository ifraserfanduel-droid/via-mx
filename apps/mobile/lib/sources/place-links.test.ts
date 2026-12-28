import assert from "node:assert/strict";
import { test } from "node:test";

import { linksForPlace } from "./place-links";

const place = { id: "p1", website: "https://place.example/" };
const source = (over: object = {}) => ({
  placeId: "p1",
  title: "Booking",
  url: "https://book.example/old",
  createdAt: "2026-12-01T00:00:00Z",
  ...over,
});

test("shows the newest booking link and the website", () => {
  const newer = source({ title: " booking ", url: "https://book.example/new", createdAt: "2026-12-02T00:00:00Z" });
  assert.deepEqual(linksForPlace(place, [source(), newer]), {
    booking: "https://book.example/new",
    website: "https://place.example/",
  });
});

test("ignores other sources and other places", () => {
  const others = [source({ title: "Menu" }), source({ title: null }), source({ placeId: "p2" })];
  assert.deepEqual(linksForPlace(place, others), { booking: null, website: "https://place.example/" });
});

test("keeps only web links", () => {
  const unsafe = source({ url: "javascript:alert(1)" });
  assert.deepEqual(linksForPlace({ id: "p1", website: "tel:123" }, [unsafe]), { booking: null, website: null });
  assert.deepEqual(linksForPlace({ id: "p1", website: null }, []), { booking: null, website: null });
});

test("shows one button when the website is the booking page", () => {
  assert.deepEqual(linksForPlace(place, [source({ url: "https://place.example/" })]), {
    booking: "https://place.example/",
    website: null,
  });
});
