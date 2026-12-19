import { getActorForRequest } from "@/lib/auth/context";
import { acceptInvite, collabStatus } from "@/lib/collab/service";

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const actor = await getActorForRequest(request);
  if (!actor) {
    return Response.json(
      { error: "Sign in to join this trip.", login: `/login?next=${encodeURIComponent(`/join/${token}`)}` },
      { status: 401 },
    );
  }
  try {
    return Response.json(await acceptInvite(actor, token));
  } catch (error) {
    return collabStatus(error);
  }
}
