import { getActorForRequest } from "@/lib/auth/context";
import { collabStatus, removeMember } from "@/lib/collab/service";

export async function DELETE(request: Request, context: { params: Promise<{ id: string; userId: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id, userId } = await context.params;
  try {
    await removeMember(actor, id, userId);
    return Response.json({ ok: true });
  } catch (error) {
    return collabStatus(error);
  }
}
