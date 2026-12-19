import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { createSwapProposal } from "@/lib/plan/propose";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    const body = (await request.json()) as { stopId?: string };
    if (!body.stopId) return Response.json({ error: "Choose a stop to swap." }, { status: 400 });
    const proposal = await createSwapProposal(actor.repo, actor.userId, id, body.stopId);
    return Response.json({ proposal });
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
