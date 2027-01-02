import assert from "node:assert/strict";
import { test } from "node:test";

import { mailErrorMessage } from "../../../packages/shared/src/auth/mail-error";
import { readRecoveryLink } from "./recovery-link";

test("a reset link gives back its session", () => {
  assert.deepEqual(readRecoveryLink("#access_token=a&refresh_token=r&type=recovery"), {
    ok: true,
    accessToken: "a",
    refreshToken: "r",
  });
});

test("expired, incomplete and other kinds of link are refused", () => {
  for (const hash of ["", "#error_code=otp_expired", "#access_token=a&type=recovery", "#access_token=a&refresh_token=r&type=signup"]) {
    assert.deepEqual(readRecoveryLink(hash), { ok: false });
  }
});

test("the email limit is explained, and other errors pass through", () => {
  assert.match(mailErrorMessage({ code: "over_email_send_rate_limit", message: "x" }), /Google or Apple/);
  assert.equal(mailErrorMessage({ message: "Something else" }), "Something else");
});
