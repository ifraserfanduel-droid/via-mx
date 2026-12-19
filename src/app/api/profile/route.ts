import { getActorForRequest } from "@/lib/auth/context";
import { parsePreferredAi } from "@/lib/ai/activity";
import { DomainError } from "@/lib/domain/errors";
import { savePreferredAi } from "@/lib/profile/service";

export async function PATCH(request: Request) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { preferred_ai?: unknown } | null;
  try {
    const preferred = parsePreferredAi(body?.preferred_ai);
    const profile = await savePreferredAi(actor, preferred);
    return Response.json({ preferred_ai: profile.preferredAi });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Could not save that preference.";
    const status = error instanceof DomainError && error.code === "INVALID" ? 400 : 503;
    return Response.json({ error: message }, { status });
  }
}
