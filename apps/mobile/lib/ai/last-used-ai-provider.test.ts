import assert from "node:assert/strict";
import test from "node:test";

import { isPreferredAi } from "@via-mx/shared/ai/launch";

test("last-used AI storage only accepts known providers", () => {
  assert.equal(isPreferredAi("claude"), true);
  assert.equal(isPreferredAi("chatgpt"), true);
  assert.equal(isPreferredAi("grok"), true);
  assert.equal(isPreferredAi("openai"), false);
});