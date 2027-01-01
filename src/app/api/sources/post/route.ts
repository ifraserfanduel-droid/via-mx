import { getActorForRequest } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { findPostPlaces, savePostPlaces, type PlaceToSave } from "@/lib/sources/post";

const LONGEST_TEXT = 8000;
type Body = { mapId?: string | null; text?: unknown; places?: PlaceToSave[]; link?: string | null; listId?: string | null };

/** With `text`, finds the places it names. With `places`, saves the ones the person ticked. `mapId` is the open map, if any. */
export async function POST(request: Request) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  try {
    const body = (await request.json()) as Body;
    const mapId = body.mapId ?? null;
    if (body.places) return Response.json(await savePostPlaces(actor, mapId, { places: body.places, link: body.link, listId: body.listId }));
    return Response.json(await findPostPlaces(actor, mapId, String(body.text ?? "").slice(0, LONGEST_TEXT)));
  } catch (error) {
    if (error instanceof DomainError) {
      return Response.json({ error: error.message }, { status: error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 400 });
    }
    return Response.json({ error: "That could not be read. Try again." }, { status: 500 });
  }
}
