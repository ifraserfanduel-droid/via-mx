import { getActorForRequest } from "@/lib/auth/context";
import { collabStatus, createInvite } from "@/lib/collab/service";
import type { InviteRole } from "@/lib/collab/model";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { role?: unknown } | null;
  const role: InviteRole = body?.role === "viewer" ? "viewer" : "editor";
  try {
    return Response.json({ invite: await createInvite(actor, id, role) });
  } catch (error) {
    return collabStatus(error);
  }
}
