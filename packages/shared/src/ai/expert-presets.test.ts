import assert from "node:assert/strict";
import test from "node:test";

import { MOBILE_EXPERT_PRESETS } from "./expert-presets.ts";
import { isPlaybookSlug } from "./playbook-slugs.ts";

test("every mobile expert preset slug is a real playbook", () => {
  assert.ok(MOBILE_EXPERT_PRESETS.length > 0);
  for (const preset of MOBILE_EXPERT_PRESETS) {
    assert.equal(
      isPlaybookSlug(preset.slug),
      true,
      `preset ${preset.slug} must exist in PLAYBOOK_SLUGS`,
    );
  }
});