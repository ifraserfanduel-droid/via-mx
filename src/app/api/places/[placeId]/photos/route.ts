import { getActorForRequest } from "@/lib/auth/context";
import { placePhotos, type PhotoPlace } from "@/lib/google/photos";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseRepository } from "@/lib/supabase/repository";
import { createClient } from "@/lib/supabase/server";
import type { AtlasRepository } from "@/lib/domain/repository";

export async function GET(request: Request, context: { params: Promise<{ placeId: string }> }) {
  const { placeId } = await context.params;
  const found = await readablePlace(request, placeId);
  if (!found) return Response.json({ error: "Place not found." }, { status: 404 });
  const photos = await placePhotos(found.repo, found.place);
  return Response.json(
    { photos },
    { headers: { "Cache-Control": "private, max-age=3600" } },
  );
}

async function readablePlace(
  request: Request,
  placeId: string,
): Promise<{ repo: AtlasRepository; place: PhotoPlace } | null> {
  const actor = await getActorForRequest(request);
  if (actor) {
    const place = await actor.repo.getPlace(placeId);
    return place ? { repo: actor.repo, place } : photosOnTrip(actor.repo, placeId);
  }
  if (!isSupabaseConfigured()) return null;
  const repo = createSupabaseRepository(await createClient());
  const place = await repo.getPlace(placeId);
  if (!place) return photosOnTrip(repo, placeId);
  const map = await repo.getMapById(place.mapId);
  if (!map?.isPublic) return null;
  return { repo, place };
}

/** A place from someone's city that this person, or anyone if it is public, can see on a trip. */
async function photosOnTrip(repo: AtlasRepository, placeId: string) {
  const found = await repo.tripPlacePhotos(placeId);
  return found ? { repo, place: { id: placeId, ...found } } : null;
}
