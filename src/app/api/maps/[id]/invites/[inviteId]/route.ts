import { getActorForRequest } from "@/lib/auth/context";
import { collabStatus, revokeInvite } from "@/lib/collab/service";

export async function DELETE(request: Request, context: { params: Promise<{ id: string; inviteId: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id, inviteId } = await context.params;
  try {
    await revokeInvite(actor, id, inviteId);
    return Response.json({ ok: true });
  } catch (error) {
    return collabStatus(error);
  }
}
