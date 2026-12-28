import { withoutCompany } from "@via-mx/shared/ai/via-mx-ask";
import { getActorForRequest } from "@/lib/auth/context";
import { listMapEvents, readThreadUrlForUser, recordPromptLaunch } from "@/lib/ai/activity";
import { isPreferredAi } from "@/lib/ai/launch";
import { DomainError } from "@/lib/domain/errors";
import { loadProfileForUser } from "@/lib/profile/service";

async function ownerMap(request: Request, mapId: string) {
  const actor = await getActorForRequest(request);
  if (!actor) return { ok: false as const, response: Response.json({ error: "Sign in to continue." }, { status: 401 }) };
  const map = await actor.repo.getMapForOwner(actor.userId, mapId);
  if (!map) return { ok: false as const, response: Response.json({ error: "Map not found." }, { status: 404 }) };
  return { ok: true as const, actor };
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owned = await ownerMap(request, id);
  if (!owned.ok) return owned.response;
  const [events, thread, profile] = await Promise.all([
    listMapEvents(owned.actor.userId, id, 50),
    readThreadUrlForUser(owned.actor.userId, id),
    loadProfileForUser(owned.actor.userId),
  ]);
  return Response.json({ events, ai_thread_url: thread, preferred_ai: profile.preferredAi });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owned = await ownerMap(request, id);
  if (!owned.ok) return owned.response;
  const body = (await request.json().catch(() => null)) as { provider?: unknown; prompt_text?: unknown; summary?: unknown } | null;
  const provider = typeof body?.provider === "string" ? body.provider.trim() : "";
  const promptText = typeof body?.prompt_text === "string" ? body.prompt_text.trim() : "";
  const summary =
    typeof body?.summary === "string" && body.summary.trim()
      ? body.summary.trim()
      : withoutCompany(promptText).replace(/\s+/g, " ").slice(0, 140);
  if (!isPreferredAi(provider)) {
    return Response.json({ error: "Choose Claude, ChatGPT, or Grok." }, { status: 400 });
  }
  try {
    const event = await recordPromptLaunch(owned.actor, { mapId: id, provider, promptText, summary });
    return Response.json({ event });
  } catch (error) {
    const message = error instanceof DomainError ? error.message : "Could not save that launch.";
    const status = error instanceof DomainError && error.code === "INVALID" ? 400 : 503;
    return Response.json({ error: message }, { status });
  }
}
