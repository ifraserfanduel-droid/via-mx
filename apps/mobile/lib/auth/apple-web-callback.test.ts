import assert from "node:assert/strict";
import { test } from "node:test";

import { readAppleCallback } from "./apple-web-callback";

test("reads the sign-in code", () => {
  assert.deepEqual(readAppleCallback("viamx://auth/callback?code=abc-123"), { ok: true, code: "abc-123" });
  assert.deepEqual(readAppleCallback("viamx://auth/callback?code=abc#"), { ok: true, code: "abc" });
});

test("reports the reason when sign-in fails", () => {
  assert.deepEqual(readAppleCallback("viamx://auth/callback?error=access_denied&error_description=Not+allowed"), {
    ok: false,
    error: "Not allowed",
  });
});

test("refuses links without a code or from another address", () => {
  assert.equal(readAppleCallback("viamx://auth/callback?state=x").ok, false);
  assert.equal(readAppleCallback("viamx://join/token?code=abc").ok, false);
});
