import assert from "node:assert/strict";
import test from "node:test";

import { createSetupTracker, type SetupAttempt, type SetupState } from "./setup-attempt";

function start(provider: SetupState["provider"] = "claude") {
  const sent: SetupAttempt[] = [];
  let ids = 0;
  const tracker = createSetupTracker((attempt) => sent.push(attempt), () => `id-${(ids += 1)}`);
  const visit = {};
  let state: SetupState = { visit, provider, connected: null, guided: false, skipped: false, step: undefined, failed: false };
  const go = (next: Partial<SetupState>) => tracker.update((state = { ...state, ...next }));
  go({});
  return { sent, go, last: () => sent[sent.length - 1] };
}

test("follows one attempt from opening to connected", () => {
  const { sent, go, last } = start();
  go({ connected: false });
  go({ step: "login" });
  go({ step: "email" });
  go({ step: "go", guided: true });
  go({ step: "add" });
  go({ step: "finish" });
  go({ connected: true });
  assert.deepEqual(sent.map((item) => item.furthest), [0, 1, 2, 3, 4, 5, 6]);
  assert.equal(last().outcome, "connected");
  go({ visit: null });
  assert.equal(last().outcome, "connected");
  assert.equal(new Set(sent.map((item) => item.id)).size, 1);
});

test("keeps the furthest step when someone goes back, and says it was closed", () => {
  const { go, last } = start();
  go({ connected: false, step: "login" });
  go({ step: "add" });
  go({ step: "login" });
  go({ visit: null });
  assert.equal(last().furthest, 4);
  assert.equal(last().outcome, "closed");
});

test("a page that only looked further on while loading counts as signing in", () => {
  const { go, last } = start();
  go({ connected: false, step: "add" });
  go({ step: "login" });
  go({ visit: null });
  assert.equal(last().furthest, 1);
});

test("ends as an error only when the page was still broken", () => {
  const broken = start();
  broken.go({ connected: false, failed: true });
  broken.go({ visit: null });
  assert.equal(broken.last().outcome, "error");
  const recovered = start();
  recovered.go({ connected: false, failed: true });
  recovered.go({ failed: false });
  recovered.go({ visit: null });
  assert.equal(recovered.last().outcome, "closed");
  assert.equal(recovered.last().hadError, true);
});

test("remembers skipping and switching to another AI", () => {
  const { sent, go, last } = start("chatgpt");
  go({ connected: false, step: "login" });
  go({ provider: "claude", step: undefined });
  assert.ok(sent.some((item) => item.provider === "chatgpt" && item.outcome === "switched"));
  go({ skipped: true });
  go({ visit: null });
  assert.equal(last().provider === "claude" ? last().outcome : "skipped", "skipped");
  assert.equal(sent.filter((item) => item.provider === "claude").at(-1)?.outcome, "skipped");
});

test("records nothing when the AI is already connected or not known yet", () => {
  const { sent, go } = start();
  go({ step: "login" });
  go({ connected: true });
  go({ visit: null });
  assert.equal(sent.length, 0);
});

test("counts connecting again as a new attempt, and sends nothing twice", () => {
  const { sent, go } = start();
  go({ connected: false });
  go({});
  go({ connected: true });
  go({ connected: false });
  assert.deepEqual(sent.map((item) => item.id), ["id-1", "id-1", "id-2"]);
});
