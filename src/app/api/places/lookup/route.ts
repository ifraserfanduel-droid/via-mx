import { getActorForRequest } from "@/lib/auth/context";
import { collabStatus } from "@/lib/collab/service";
import { autocompletePlaces, cityCentre, lookupExternalPlace, nearbyPlace, searchPlaces } from "@/lib/google/places";
import { allowBackgroundCall, spendPlaceSearch } from "@/lib/places/allowance";

interface LookupBody {
  kind?: "autocomplete" | "search" | "details" | "nearby" | "cities" | "city";
  query?: string;
  placeId?: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  minRating?: number;
  includedType?: string;
  openNow?: boolean;
  maxResults?: number;
}

/** Place search for the mobile app, so the Google key stays here and the monthly limit applies. */
export async function POST(request: Request) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to search for places." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as LookupBody | null;
  const query = body?.query?.trim().slice(0, 200) ?? "";
  const lat = Number.isFinite(body?.lat) ? body?.lat : undefined;
  const lng = Number.isFinite(body?.lng) ? body?.lng : undefined;

  try {
    if (body?.kind === "autocomplete") {
      const allowed = await allowBackgroundCall(actor.userId, "autocomplete");
      return Response.json({ suggestions: allowed ? await autocompletePlaces({ input: query, lat, lng }) : [] });
    }
    if (body?.kind === "cities") {
      const allowed = await allowBackgroundCall(actor.userId, "autocomplete");
      return Response.json({ suggestions: allowed ? await autocompletePlaces({ input: query, citiesOnly: true }) : [] });
    }
    if (body?.kind === "city" && body.placeId) {
      const allowed = await allowBackgroundCall(actor.userId, "autocomplete");
      return Response.json({ centre: allowed ? await cityCentre(body.placeId) : null });
    }
    if (body?.kind === "search" && query) {
      await spendPlaceSearch(actor.userId);
      const { results } = await searchPlaces({ ...body, query, lat, lng });
      return Response.json({ results });
    }
    if (body?.kind === "details" && body.placeId) {
      await spendPlaceSearch(actor.userId);
      return Response.json({ place: await lookupExternalPlace(body.placeId) });
    }
    if (body?.kind === "nearby" && lat != null && lng != null) {
      await spendPlaceSearch(actor.userId);
      const { place } = await nearbyPlace(lat, lng);
      return Response.json({ place });
    }
  } catch (error) {
    return collabStatus(error);
  }
  return Response.json({ error: "That search is not supported." }, { status: 400 });
}
