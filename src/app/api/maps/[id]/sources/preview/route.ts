import { getActorForRequest } from "@/lib/auth/context";
import { loadSnapshot } from "@/lib/domain/service";
import { previewImportedLink } from "@/lib/sources/import";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    await loadSnapshot(actor.repo, actor.userId, id);
    const body = (await request.json()) as { url?: string };
    if (!body.url?.trim()) return Response.json({ error: "Paste a link first." }, { status: 400 });
    const preview = await previewImportedLink(body.url, actor.userId);
    return Response.json(preview);
  } catch (error) {
    const message = error instanceof Error ? error.message : "That link could not be read.";
    return Response.json({ error: message }, { status: 400 });
  }
}
