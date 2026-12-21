import assert from "node:assert/strict";
import test from "node:test";

import { fillScript, guideScript, hasUsedConnector, launchRoute, parsePageMessage } from "./page-assistant.ts";

test("searches continue the saved thread", () => {
  assert.equal(launchRoute({ onThread: true, onNewChat: false, hasThread: true }), "fill-open-thread");
  assert.equal(launchRoute({ onThread: false, onNewChat: false, hasThread: true }), "reload-thread");
});

test("a fresh chat or a missing thread starts a new chat", () => {
  assert.equal(launchRoute({ onThread: false, onNewChat: true, hasThread: true }), "new-chat");
  assert.equal(launchRoute({ onThread: false, onNewChat: false, hasThread: false }), "new-chat");
});

test("page messages outside the two known shapes are ignored", () => {
  assert.deepEqual(parsePageMessage('{"type":"viamx-fill","id":"a","ok":true}'), { type: "viamx-fill", id: "a", ok: true });
  assert.deepEqual(parsePageMessage('{"type":"viamx-step","step":"login"}'), { type: "viamx-step", step: "login" });
  assert.equal(parsePageMessage('{"type":"viamx-step","step":"other"}'), null);
  assert.equal(parsePageMessage("null"), null);
  assert.equal(parsePageMessage("not json"), null);
});

test("connector use is matched to the right provider", () => {
  const events = [
    { kind: "mcp_action", provider: "Claude" },
    { kind: "prompt_launched", provider: "grok" },
  ];
  assert.equal(hasUsedConnector(events, "claude"), true);
  assert.equal(hasUsedConnector(events, "grok"), false);
});

test("page scripts are valid JavaScript with awkward text", () => {
  const text = 'Map "Joe\'s" </script> `${x}`\nline two';
  assert.doesNotThrow(() => new Function(fillScript({ id: "a", text, onlyIfEmpty: true, timeout: 1 })));
  assert.doesNotThrow(() => new Function(guideScript({ provider: "claude", url: "https://example.com/api/mcp", active: true })));
  assert.doesNotThrow(() => new Function(guideScript(null)));
});
