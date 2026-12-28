import assert from "node:assert/strict";
import { test } from "node:test";

import { PREFERRED_AIS } from "../ai/launch";
import { normalizeProfile } from "./model";

test("every assistant the app offers is kept as a preference", () => {
  for (const preferredAi of PREFERRED_AIS) assert.equal(normalizeProfile({ preferredAi }).preferredAi, preferredAi);
  assert.equal(normalizeProfile({ preferredAi: "other" }).preferredAi, null);
});
