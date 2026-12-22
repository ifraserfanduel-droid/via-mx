import assert from "node:assert/strict";
import test from "node:test";

import { isViaMxResource } from "./oauth-params.ts";

const ORIGIN = "https://via-mx.vercel.app";

test("accepts Via-MX's connector address and nothing else", () => {
  assert.equal(isViaMxResource(`${ORIGIN}/api/mcp`, ORIGIN), true);
  assert.equal(isViaMxResource(`${ORIGIN}/api/mcp/`, ORIGIN), true);
  assert.equal(isViaMxResource(`${ORIGIN}/`, ORIGIN), true);
  assert.equal(isViaMxResource("https://evil.example/mcp", ORIGIN), false);
  assert.equal(isViaMxResource(`${ORIGIN}.evil.example/api/mcp`, ORIGIN), false);
});
