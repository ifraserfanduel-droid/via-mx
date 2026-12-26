import assert from "node:assert/strict";
import { test } from "node:test";

import { latestAskPlaceIds, type AskEvent } from "./latest-ask.ts";

const at = (minute: number) => new Date(Date.UTC(2026, 11, 26, 22, minute)).toISOString();
const add = (id: string, minute: number): AskEvent => ({ kind: "mcp_action", toolName: "add_place", metadata: { place_id: id }, createdAt: at(minute) });
const ask = (minute: number): AskEvent => ({ kind: "prompt_launched", toolName: null, metadata: {}, createdAt: at(minute) });

test("the latest ask is what was added after the last question", () => {
  assert.deepEqual(latestAskPlaceIds([add("old", 5), ask(9), add("museum", 12), add("softplay", 13)]), ["softplay", "museum"]);
});

test("a question that has added nothing yet keeps the one before it", () => {
  assert.deepEqual(latestAskPlaceIds([ask(9), add("museum", 12), ask(20)]), ["museum"]);
});

test("questions typed straight into the assistant are told apart by time", () => {
  assert.deepEqual(latestAskPlaceIds([add("old", 0), add("new", 45)]), ["new"]);
});

test("places added together all count", () => {
  const bulk: AskEvent = { kind: "mcp_action", toolName: "bulk_add_places", metadata: { place_ids: ["a", "b"] }, createdAt: at(3) };
  assert.deepEqual(latestAskPlaceIds([bulk]), ["a", "b"]);
  assert.deepEqual(latestAskPlaceIds([]), []);
});
