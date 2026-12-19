import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { acceptProposal } from "@/lib/plan/propose";

export async function POST(request: Request, context: { params: Promise<{ id: string; proposalId: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id, proposalId } = await context.params;
  try {
    const body = (await request.json().catch(() => ({}))) as { choice?: number | null };
    await acceptProposal(actor.repo, actor.userId, id, proposalId, body.choice);
    return Response.json({ ok: true });
  } catch (error) {
    return planError(error);
  }
}

function planError(error: unknown) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  const status =
    error instanceof DomainError
      ? error.code === "NOT_FOUND"
        ? 404
        : error.code === "FORBIDDEN"
          ? 403
          : error.code === "RATE_LIMIT"
            ? 429
            : 400
      : 500;
  return Response.json({ error: message }, { status });
}
