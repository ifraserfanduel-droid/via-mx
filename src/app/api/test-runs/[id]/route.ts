import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { clearTestRun, getTestRunDetail, presentTestRun } from "@/lib/test-runs/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    const detail = await getTestRunDetail(actor.userId, id);
    if (!detail) return Response.json({ error: "Test run not found." }, { status: 404 });
    return Response.json({ run: presentTestRun(detail) });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Could not load that test run.";
    return Response.json({ error: message }, { status: 503 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    const result = await clearTestRun(actor.userId, id);
    return Response.json(result);
  } catch (error) {
    if (error instanceof DomainError && error.code === "NOT_FOUND") {
      return Response.json({ error: error.message }, { status: 404 });
    }
    const message = error instanceof DomainError ? error.message : "Could not clear that test run.";
    return Response.json({ error: message }, { status: 503 });
  }
}
