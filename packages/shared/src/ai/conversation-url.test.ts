import assert from "node:assert/strict";
import test from "node:test";

import {
  isPersistableConversationUrl,
  isPrefilledLaunchUrl,
  isProviderEntryUrl,
  providerFromUrl,
  providerHomeUrl,
} from "./conversation-url.ts";

test("providerFromUrl and persistable chat detection", () => {
  assert.equal(providerFromUrl("https://claude.ai/chat/11111111-2222-3333-4444-555555555555"), "claude");
  assert.equal(isPersistableConversationUrl("https://claude.ai/chat/11111111-2222-3333-4444-555555555555"), true);
  assert.equal(isPersistableConversationUrl("https://claude.ai/new"), false);
  assert.equal(providerFromUrl("https://chatgpt.com/c/11111111-2222-3333-4444-555555555555"), "chatgpt");
  assert.equal(providerHomeUrl("grok"), "https://grok.com/");
});

test("isPrefilledLaunchUrl detects Via-MX prefilled chats", () => {
  assert.equal(isPrefilledLaunchUrl("https://chatgpt.com/?q=hello"), true);
  assert.equal(isPrefilledLaunchUrl("https://claude.ai/chat/11111111-2222-3333-4444-555555555555"), false);
});

test("isProviderEntryUrl distinguishes home from chat", () => {
  assert.equal(isProviderEntryUrl("https://claude.ai/new", "claude"), true);
  assert.equal(isProviderEntryUrl("https://claude.ai/chat/11111111-2222-3333-4444-555555555555", "claude"), false);
  assert.equal(isProviderEntryUrl("https://chatgpt.com/", "chatgpt"), true);
  assert.equal(isProviderEntryUrl("https://claude.ai/", "claude"), true);
  assert.equal(isProviderEntryUrl("https://gemini.google.com/app", "gemini"), true);
});

test("gemini thread URLs are persistable", () => {
  assert.equal(isPersistableConversationUrl("https://gemini.google.com/app/a1b2c3d4e5f67890"), true);
  assert.equal(isPersistableConversationUrl("https://gemini.google.com/app"), false);
});

test("grok threads on the current /c/ path are resumed", () => {
  assert.equal(isPersistableConversationUrl("https://grok.com/c/11111111-2222-3333-4444-555555555555"), true);
});
