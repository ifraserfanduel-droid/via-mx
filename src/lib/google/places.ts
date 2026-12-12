import "server-only";

import { findDemoPlace, searchDemoCatalog, toSearchResult } from "@/lib/demo/catalog";
import { distanceMeters } from "@/lib/domain/text";
import type { PlaceSearchResult } from "@/lib/domain/types";
import { placesApiKey } from "@/lib/env";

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
  "places.websiteUri",
  "places.nationalPhoneNumber",
].join(",");

const DETAIL_MASK = SEARCH_MASK.replaceAll("places.", "");

export async function searchPlaces(input: PlaceSearchInput): Promise<{
  results: PlaceSearchResult[];
  source: "google" | "demo";
  notice?: string;
}> {
  const key = placesApiKey();
  if (!key) {
    return {
      results: searchDemoCatalog(input),
      source: "demo",
      notice:
        "Google Places is not configured. These results are from the built-in Fieldnote demo catalog.",
    };
  }
  const results = await searchGoogle(key, input);
  return { results, source: "google" };
}

export async function lookupExternalPlace(googlePlaceId: string): Promise<PlaceSearchResult | null> {
  const demo = findDemoPlace(googlePlaceId);
  if (demo) return toSearchResult(demo);
  const key = placesApiKey();
  if (!key) return null;
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": DETAIL_MASK,
    },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const place = (await response.json()) as GooglePlace;
  return mapGooglePlace(place);
}

async function searchGoogle(key: string, input: PlaceSearchInput): Promise<PlaceSearchResult[]> {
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
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": SEARCH_MASK,
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = (await response.json()) as { places?: GooglePlace[] };
  let results = (payload.places ?? []).map(mapGooglePlace).filter((place): place is PlaceSearchResult => place != null);
  if (input.minRating != null) {
    results = results.filter((place) => (place.rating ?? 0) >= input.minRating!);
  }
  if (input.lat != null && input.lng != null && input.radiusMeters) {
    const origin = { lat: input.lat, lng: input.lng };
    results = results.filter((place) => distanceMeters(origin, place) <= input.radiusMeters!);
  }
  return results;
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
    source: "google",
  };
}
