import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { loadSnapshot, refreshLegs } from "@/lib/domain/service";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    const body = (await request.json().catch(() => ({}))) as { dayId?: string | null };
    await refreshLegs(actor.repo, actor.userId, id, body.dayId);
    const snapshot = await loadSnapshot(actor.repo, actor.userId, id);
    return Response.json({
      days: snapshot.days,
      stops: snapshot.stops,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    const status = error instanceof DomainError ? (error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400) : 500;
    return Response.json({ error: message }, { status });
  }
}
