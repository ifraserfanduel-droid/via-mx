import assert from "node:assert/strict";
import test from "node:test";

import { PLAYBOOK_SLUGS } from "@via-mx/shared/ai/playbook-slugs";

import { findPlaybook, PLAYBOOKS } from "./playbooks";

test("playbooks.ts stays aligned with shared PLAYBOOK_SLUGS", () => {
  const slugs = new Set(PLAYBOOKS.map((p) => p.slug));
  for (const slug of PLAYBOOK_SLUGS) {
    assert.ok(slugs.has(slug), `missing playbook implementation for ${slug}`);
    assert.ok(findPlaybook(slug), `findPlaybook failed for ${slug}`);
  }
  for (const playbook of PLAYBOOKS) {
    assert.ok(
      (PLAYBOOK_SLUGS as readonly string[]).includes(playbook.slug),
      `playbook ${playbook.slug} missing from PLAYBOOK_SLUGS`,
    );
  }
});