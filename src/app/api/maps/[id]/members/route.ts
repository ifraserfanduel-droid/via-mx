import { getActorForRequest } from "@/lib/auth/context";
import { collabStatus, listTripPeople } from "@/lib/collab/service";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    return Response.json(await listTripPeople(actor, id));
  } catch (error) {
    return collabStatus(error);
  }
}
