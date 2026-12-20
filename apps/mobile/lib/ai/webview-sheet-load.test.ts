import assert from "node:assert/strict";
import test from "node:test";

/**
 * Documents the intended policy (handlers live in React hook; logic mirrored here for regression).
 */
test("HTTP overlay policy: clear error when document load ends", () => {
  let loadError: string | null = "Server returned HTTP 503. Try again later.";
  let inFlight = true;

  const onHttpError = (statusCode: number) => {
    if (statusCode >= 400 && inFlight) loadError = `Server returned HTTP ${statusCode}. Try again later.`;
  };

  const onLoadEnd = () => {
    inFlight = false;
    loadError = null;
  };

  onHttpError(503);
  assert.ok(loadError?.includes("503"));
  onLoadEnd();
  assert.equal(loadError, null);
});