import assert from "node:assert/strict";
import test from "node:test";

test("last-used AI storage only accepts known providers", async () => {
  const { isPreferredAi } = await import("@via-mx/shared/ai/launch");
  assert.equal(isPreferredAi("claude"), true);
  assert.equal(isPreferredAi("chatgpt"), true);
  assert.equal(isPreferredAi("grok"), true);
  assert.equal(isPreferredAi("openai"), false);
});