import { DEFAULT_TEST_AREA } from "@/lib/test-runs/types";

export function buildTestRunPrompt(input: {
  testRunId: string;
  areaQuery?: string;
  aiName?: string;
}): string {
  const area = (input.areaQuery ?? DEFAULT_TEST_AREA).trim() || DEFAULT_TEST_AREA;
  const ai = (input.aiName ?? "your AI").trim() || "your AI";
  return [
    `You are running a Via-MX social discovery TEST RUN (id: ${input.testRunId}) as ${ai}.`,
    `Search ONLY social posts on TikTok, Instagram, YouTube, X, and Reddit for the 10–15 best places to eat and drink in ${area}.`,
    "Do not use Google Maps, TripAdvisor, editorial listicles, blogs, or any non-social discovery source.",
    "Only keep places whose posts you actually opened.",
    `For each place, save it with the Via-MX MCP tool save_test_run_place using test_run_id "${input.testRunId}".`,
    "Include: name; one or more sources with platform, url (opened link), creator_handle; follower_count / post_views / post_likes when visible on the post (omit when unknown); and creator_says (one line on what the creator says).",
    "Do not call add_place, bulk_add_places, or pin anything to a map — test results stay isolated from the real map.",
    "When finished, you can call list_test_run_results to confirm what was saved.",
  ].join(" ");
}

export function testRunSummaryLabel(input: { areaQuery: string; aiName: string }): string {
  const area = input.areaQuery.trim() || DEFAULT_TEST_AREA;
  const short = area.length > 40 ? `${area.slice(0, 37)}…` : area;
  return `Test run · ${input.aiName} · ${short}`;
}
