import assert from "node:assert/strict";
import test from "node:test";

import {
  buildSecureStoreKey,
  conversationStorageKey,
  lastUsedAiProviderStorageKey,
  sanitizeSecureStoreKeyPart,
} from "./secure-store-key.ts";

test("sanitizeSecureStoreKeyPart replaces disallowed characters", () => {
  assert.equal(sanitizeSecureStoreKeyPart("viamx:ai-hub:last"), "viamx_ai-hub_last");
  assert.match(sanitizeSecureStoreKeyPart("550e8400-e29b-41d4-a716-446655440000"), /^[\w.-]+$/);
});

test("buildSecureStoreKey produces expo-secure-store compatible keys", () => {
  const key = buildSecureStoreKey("viamx", "ai-conversation", "map:id/with/slashes", "claude");
  assert.match(key, /^[\w.-]+$/);
  assert.ok(!key.includes(":"));
  assert.ok(!key.includes("/"));
});

test("AI hub storage keys use dot separators only", () => {
  assert.equal(lastUsedAiProviderStorageKey(), "viamx.ai-hub.last-provider");
  const convo = conversationStorageKey("550e8400-e29b-41d4-a716-446655440000", "claude");
  assert.match(convo, /^[\w.-]+$/);
  assert.ok(!convo.includes(":"));
});