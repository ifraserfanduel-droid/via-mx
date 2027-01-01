import "server-only";

import type { PlacePhotoRef, PlaceRecord } from "@/lib/domain/types";
import type { AtlasRepository } from "@/lib/domain/repository";
import { isPlacePhotoName, photoRefsFromJson } from "@/lib/google/photo-refs";
import { isServiceRoleConfigured, placesApiKey } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseRepository } from "@/lib/supabase/repository";

const PHOTO_WIDTH = 800;
const memory = new Map<string, PlacePhotoRef[]>();

export type PhotoPlace = Pick<PlaceRecord, "id" | "photoRefs" | "googlePlaceId">;

export async function placePhotos(repo: AtlasRepository, place: PhotoPlace): Promise<PlacePhotoRef[]> {
  if (Array.isArray(place.photoRefs)) return place.photoRefs.slice(0, 5);
  const cached = memory.get(place.id);
  if (cached) return cached;
  const result = await fetchPlacePhotos(place.googlePlaceId);
  if (!result.store) return result.photos;
  memory.set(place.id, result.photos);
  await rememberPhotos(repo, place.id, result.photos);
  return result.photos;
}

async function fetchPlacePhotos(googlePlaceId: string | null): Promise<{ photos: PlacePhotoRef[]; store: boolean }> {
  if (!googlePlaceId || googlePlaceId.startsWith("demo:")) return { photos: [], store: true };
  const key = placesApiKey();
  if (!key) return { photos: [], store: false };
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "photos",
      Referer: process.env.NEXT_PUBLIC_APP_URL || "https://via-mx.vercel.app/",
    },
  });
  if (!response.ok) return { photos: [], store: false };
  const payload = (await response.json()) as { photos?: unknown };
  return { photos: photoRefsFromJson(googlePhotos(payload.photos)) ?? [], store: true };
}

function googlePhotos(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((item) => {
    if (!item || typeof item !== "object") return item;
    const record = item as Record<string, unknown>;
    return {
      name: record.name,
      attributions: record.authorAttributions ?? record.attributions,
    };
  });
}

async function rememberPhotos(repo: AtlasRepository, placeId: string, photos: PlacePhotoRef[]) {
  try {
    await repo.patchPlace(placeId, { photoRefs: photos });
    return;
  } catch {
    // A viewer cannot write the row, or the photo_refs column is not migrated yet.
  }
  if (!isServiceRoleConfigured()) return;
  try {
    await createSupabaseRepository(createAdminClient()).patchPlace(placeId, { photoRefs: photos });
  } catch {
    // Keep the in-memory copy for this process.
  }
}

export async function placePhotoResponse(name: string): Promise<Response> {
  if (!isPlacePhotoName(name)) return new Response("Not found", { status: 404 });
  const key = placesApiKey();
  if (!key) return new Response("Not found", { status: 404 });
  const upstream = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=${PHOTO_WIDTH}`, {
    headers: {
      "X-Goog-Api-Key": key,
      Referer: process.env.NEXT_PUBLIC_APP_URL || "https://via-mx.vercel.app/",
    },
    redirect: "follow",
  });
  if (!upstream.ok || !upstream.body) return new Response("Not found", { status: 404 });
  const type = upstream.headers.get("content-type") ?? "";
  if (!type.startsWith("image/")) return new Response("Not found", { status: 404 });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
    },
  });
}
