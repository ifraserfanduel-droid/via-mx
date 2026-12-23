import assert from "node:assert/strict";
import test from "node:test";

import { latestConnections } from "./connected-clients.ts";

const ALL = ["claude", "chatgpt", "grok", "gemini"] as const;
const client = (name: string, createdAt = "2026-12-01") => ({ name, createdAt });

test("each assistant gets its own newest connection", () => {
  const clients = [client("ChatGPT", "2026-12-23"), client("ChatGPT", "2026-12-02"), client("Claude")];
  assert.deepEqual(latestConnections(clients, ALL), { claude: "2026-12-01", chatgpt: "2026-12-23" });
  assert.deepEqual(latestConnections([], ALL), {});
});

test("other apps do not count as an assistant's tab", () => {
  assert.deepEqual(latestConnections([client("Claude Code (via-mx)"), client("Cursor"), client("")], ALL), {});
});
