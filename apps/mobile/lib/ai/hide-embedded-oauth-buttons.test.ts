import assert from "node:assert/strict";
import test from "node:test";

import { isAiProviderSignInHost, shouldHideEmbeddedOAuthButtons } from "./hide-embedded-oauth-buttons.ts";

test("shouldHideEmbeddedOAuthButtons only on AI provider hosts", () => {
  assert.equal(shouldHideEmbeddedOAuthButtons("https://claude.ai/login"), true);
  assert.equal(shouldHideEmbeddedOAuthButtons("https://www.chatgpt.com/"), true);
  assert.equal(shouldHideEmbeddedOAuthButtons("https://auth.openai.com/authorize"), true);
  assert.equal(shouldHideEmbeddedOAuthButtons("https://grok.com/sign-in"), true);
  assert.equal(shouldHideEmbeddedOAuthButtons("https://accounts.x.ai/oauth"), true);
  assert.equal(shouldHideEmbeddedOAuthButtons("https://accounts.google.com/signin"), false);
  assert.equal(shouldHideEmbeddedOAuthButtons("https://via-mx.vercel.app/ai-guide.md"), false);
});

test("isAiProviderSignInHost matches subdomains", () => {
  assert.equal(isAiProviderSignInHost("api.claude.ai"), true);
  assert.equal(isAiProviderSignInHost("google.com"), false);
});