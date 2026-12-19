import type { PlaceSearchResult } from "@via-mx/shared/domain/types";

import { googleMapsApiKey } from "@/lib/env";

export interface PlaceSearchInput {
  query: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  minRating?: number;
  includedType?: string;
  openNow?: boolean;
  maxResults?: number;
}

interface GooglePlace {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  priceLevel?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  currentOpeningHours?: { openNow?: boolean };
  googleMapsUri?: string;
  types?: string[];
  primaryType?: string;
  servesBeer?: boolean;
  servesWine?: boolean;
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  servesBrunch?: boolean;
  servesVegetarianFood?: boolean;
  servesCocktails?: boolean;
  websiteUri?: string;
  nationalPhoneNumber?: string;
}

const SEARCH_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.rating",
  "places.userRatingCount",
  "places.priceLevel",
  "places.regularOpeningHours",
  "places.currentOpeningHours",
  "places.googleMapsUri",
  "places.types",
  "places.primaryType",
  "places.servesBeer",
  "places.servesWine",
  "places.servesBreakfast",
  "places.servesLunch",
  "places.servesDinner",
  "places.servesBrunch",
  "places.servesVegetarianFood",
  "places.servesCocktails",
  "places.websiteUri",
  "places.nationalPhoneNumber",
].join(",");

const DETAIL_MASK = SEARCH_MASK.replaceAll("places.", "");

function placesHeaders(key: string, fieldMask: string, json = false): HeadersInit {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    "X-Goog-Api-Key": key,
    "X-Goog-FieldMask": fieldMask,
  };
}

function requireKey(): string {
  const key = googleMapsApiKey();
  if (!key) throw new Error("Set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY to search Google Places.");
  return key;
}

export async function searchPlaces(input: PlaceSearchInput): Promise<PlaceSearchResult[]> {
  const key = requireKey();
  const body: Record<string, unknown> = {
    textQuery: input.query,
    pageSize: Math.min(Math.max(input.maxResults ?? 8, 1), 20),
  };
  if (input.minRating != null) body.minRating = input.minRating;
  if (input.openNow) body.openNow = true;
  if (input.includedType) body.includedType = input.includedType;
  if (input.lat != null && input.lng != null) {
    body.locationBias = {
      circle: {
        center: { latitude: input.lat, longitude: input.lng },
        radius: input.radiusMeters ?? 8000,
      },
    };
  }
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: placesHeaders(key, SEARCH_MASK, true),
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = (await response.json()) as { places?: GooglePlace[] };
  return (payload.places ?? []).map(mapGooglePlace).filter((place): place is PlaceSearchResult => place != null);
}

export async function lookupPlace(googlePlaceId: string): Promise<PlaceSearchResult | null> {
  const key = requireKey();
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
    headers: placesHeaders(key, DETAIL_MASK),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const place = (await response.json()) as GooglePlace;
  return mapGooglePlace(place);
}

function mapGooglePlace(place: GooglePlace): PlaceSearchResult | null {
  const lat = place.location?.latitude;
  const lng = place.location?.longitude;
  const name = place.displayName?.text?.trim();
  if (!place.id || !name || lat == null || lng == null) return null;
  return {
    googlePlaceId: place.id,
    name,
    address: place.formattedAddress ?? null,
    lat,
    lng,
    rating: place.rating ?? null,
    userRatingsTotal: place.userRatingCount ?? null,
    priceLevel: place.priceLevel ?? null,
    weekdayHours: place.regularOpeningHours?.weekdayDescriptions ?? [],
    openNow: place.currentOpeningHours?.openNow ?? null,
    website: place.websiteUri ?? null,
    phone: place.nationalPhoneNumber ?? null,
    googleMapsUrl: place.googleMapsUri ?? null,
    types: place.types ?? [],
    primaryType: place.primaryType ?? null,
    servesBeer: place.servesBeer || undefined,
    servesWine: place.servesWine || undefined,
    servesBreakfast: place.servesBreakfast || undefined,
    servesLunch: place.servesLunch || undefined,
    servesDinner: place.servesDinner || undefined,
    servesBrunch: place.servesBrunch || undefined,
    servesVegetarianFood: place.servesVegetarianFood || undefined,
    servesCocktails: place.servesCocktails || undefined,
    source: "google",
  };
}
