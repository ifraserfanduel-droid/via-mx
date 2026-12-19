import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { saveImportedLink } from "@/lib/domain/service";
import type { SourceDraft } from "@/lib/domain/types";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
      source?: SourceDraft;
      placeId?: string | null;
      googlePlaceId?: string | null;
      name?: string | null;
      listId?: string | null;
      lat?: number | null;
      lng?: number | null;
      address?: string | null;
      note?: string | null;
    };
    if (!body.source?.type) return Response.json({ error: "A source is required." }, { status: 400 });
    const saved = await saveImportedLink(actor.repo, actor.userId, { mapId: id, ...body, source: body.source });
    return Response.json(saved);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something went wrong.";
    const status = error instanceof DomainError ? (error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400) : 500;
    return Response.json({ error: message }, { status });
  }
}
