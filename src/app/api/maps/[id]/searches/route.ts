import { getActorForRequest } from "@/lib/auth/context";
import { listSearchEvents } from "@/lib/ai/activity";

/** The signed-in person's own searches on a map. Other members' searches are never returned. */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const map = await actor.repo.getMapForOwner(actor.userId, id);
  if (!map) return Response.json({ error: "Map not found." }, { status: 404 });
  return Response.json({ events: await listSearchEvents(actor.userId, id) });
}
