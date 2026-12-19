import { getActorForRequest } from "@/lib/auth/context";
import { parseThreadUrl, writeThreadUrl } from "@/lib/ai/activity";
import { DomainError } from "@/lib/domain/errors";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const map = await actor.repo.getMapForOwner(actor.userId, id);
  if (!map) return Response.json({ error: "Map not found." }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { ai_thread_url?: unknown } | null;
  try {
    const url = parseThreadUrl(body?.ai_thread_url);
    const saved = await writeThreadUrl(actor, id, url);
    return Response.json({ ai_thread_url: saved });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Could not save that chat link.";
    const status = error instanceof DomainError && error.code === "INVALID" ? 400 : 503;
    return Response.json({ error: message }, { status });
  }
}
