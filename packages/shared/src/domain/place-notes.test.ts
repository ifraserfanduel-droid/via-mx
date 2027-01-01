import assert from "node:assert/strict";
import { test } from "node:test";

import { notesTitle, personNoteFromRow, withPersonNotes } from "./place-notes.ts";
import type { PlaceRecord } from "./types.ts";

const place = (id: string, personalNotes: string | null = null) => ({ id, name: id, personalNotes }) as PlaceRecord;
const row = (place_id: string, body: string, extra: object = {}) => personNoteFromRow({ place_id, body, mine: true, shared: false, has_others: true, by: null, ...extra });

test("your note is yours to edit and other people's are only to read", () => {
  const [a, b] = withPersonNotes([place("a"), place("b", "on the place")], [row("a", "mine"), row("a", "theirs", { mine: false, shared: true, by: "Fran" })]);
  assert.equal(a.personalNotes, "mine");
  assert.equal(a.sharesNotes, false);
  assert.deepEqual(a.othersNotes, [{ by: "Fran", body: "theirs" }]);
  assert.equal(b.personalNotes, "on the place");
  assert.equal(b.sharesNotes, undefined);
});

test("someone else's note never lands in your own box", () => {
  const [a] = withPersonNotes([place("a")], [row("a", "theirs", { mine: false, shared: true })]);
  assert.equal(a.personalNotes, null);
  assert.equal(notesTitle(a.othersNotes![0].by), "Someone else's notes");
});

test("there is nobody to show a note to on a public map only you are on", () => {
  assert.equal(withPersonNotes([place("a")], [row("a", "mine", { has_others: false })])[0].sharesNotes, undefined);
});
