import assert from "node:assert/strict";
import test from "node:test";

import { withTimeout } from "./with-timeout.ts";

test("withTimeout returns fallback when promise is slow", async () => {
  const result = await withTimeout(
    new Promise<string>((resolve) => setTimeout(() => resolve("late"), 200)),
    20,
    "fast",
  );
  assert.equal(result, "fast");
});