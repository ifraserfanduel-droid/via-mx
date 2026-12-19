import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { PLATFORM_LABEL } from "@/lib/ai/platforms";
import { isPreferredAi } from "@/lib/ai/launch";
import { buildTestRunPrompt, testRunSummaryLabel } from "@/lib/test-runs/prompt";
import { createTestRun, listTestRuns, presentTestRunList } from "@/lib/test-runs/service";
import { DEFAULT_TEST_AREA } from "@/lib/test-runs/types";

export async function GET(request: Request) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    const runs = await listTestRuns(actor.userId);
    return Response.json({ runs: presentTestRunList(runs) });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Could not load test runs.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as {
    label?: unknown;
    area_query?: unknown;
    ai_name?: unknown;
  } | null;
  const areaQuery =
    typeof body?.area_query === "string" && body.area_query.trim() ? body.area_query.trim() : DEFAULT_TEST_AREA;
  const rawAi = typeof body?.ai_name === "string" ? body.ai_name.trim() : "";
  const aiName = isPreferredAi(rawAi.toLowerCase())
    ? PLATFORM_LABEL[rawAi.toLowerCase() as "claude" | "chatgpt" | "grok"]
    : rawAi || "Claude";
  const label =
    typeof body?.label === "string" && body.label.trim()
      ? body.label.trim()
      : testRunSummaryLabel({ areaQuery, aiName });
  try {
    const run = await createTestRun(actor.userId, { label, areaQuery, aiName });
    const prompt = buildTestRunPrompt({ testRunId: run.id, areaQuery: run.areaQuery, aiName: run.aiName });
    return Response.json({
      run: {
        id: run.id,
        label: run.label,
        area_query: run.areaQuery,
        ai_name: run.aiName,
        status: run.status,
        created_at: run.createdAt,
      },
      prompt,
      summary: testRunSummaryLabel({ areaQuery: run.areaQuery, aiName: run.aiName }),
    });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Could not start that test run.";
    const status = error instanceof DomainError && error.code === "INVALID" ? 400 : 503;
    return Response.json({ error: message }, { status });
  }
}
