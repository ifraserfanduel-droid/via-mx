import assert from "node:assert/strict";
import { test } from "node:test";

import { whyAdded } from "./why-added.ts";

const source = { id: "s", title: "A friend", snippet: "Great tacos" } as never;
const note = (id: string, body: string, sources: never[] = []) => ({ note: { id, body } as never, sources, missing: !sources.length });

test("the research note leads, credited to the source attached to it", () => {
  const why = whyAdded({ researchNotes: "Best ramen" }, [note("1", "Other"), note("2", "Best ramen", [source])], []);
  assert.deepEqual(why, { text: "Best ramen", from: "A friend", noteId: "2" });
});

test("without a research note the earliest note leads, then a source snippet", () => {
  assert.equal(whyAdded({ researchNotes: null }, [note("1", "First"), note("2", "Second")], [])?.text, "First");
  assert.equal(whyAdded({ researchNotes: null }, [], [source])?.text, "Great tacos");
  assert.equal(whyAdded({ researchNotes: null }, [], []), null);
});
