import { Platform } from "react-native";
import type { PlaceSearchResult } from "@via-mx/shared/domain/types";
import { distanceMeters } from "@via-mx/shared/domain/text";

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

/** A key restricted to an app is only accepted over REST when the request names that app. */
function appIdentityHeaders(): Record<string, string> {
  if (Platform.OS === "ios") return { "X-Ios-Bundle-Identifier": "com.inactra.viamx" };
  const certificate = process.env.EXPO_PUBLIC_ANDROID_CERT_SHA1?.trim();
  if (!certificate) return {};
  return { "X-Android-Package": "com.inactra.viamx", "X-Android-Cert": certificate };
}

function placesHeaders(key: string, fieldMask: string, json = false): HeadersInit {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    "X-Goog-Api-Key": key,
    ...appIdentityHeaders(),
    "X-Goog-FieldMask": fieldMask,
  };
}

function requireKey(): string {
  const key = googleMapsApiKey();
  if (!key) throw new Error("Set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY to search Google Places.");
  return key;
}

export type PlaceSuggestion = { placeId: string; label: string; detail: string };

export async function autocompletePlaces(input: {
  input: string;
  lat?: number;
  lng?: number;
}): Promise<PlaceSuggestion[]> {
  const text = input.input.trim();
  if (text.length < 2) return [];
  const key = googleMapsApiKey();
  if (!key) return [];
  const body: Record<string, unknown> = { input: text };
  if (input.lat != null && input.lng != null) {
    body.locationBias = {
      circle: {
        center: { latitude: input.lat, longitude: input.lng },
        radius: 8000,
      },
    };
  }
  const response = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: placesHeaders(
      key,
      "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat",
      true,
    ),
    body: JSON.stringify(body),
  });
  if (!response.ok) return [];
  const payload = (await response.json()) as {
    suggestions?: Array<{
      placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
      };
    }>;
  };
  return (payload.suggestions ?? [])
    .map((row) => {
      const pred = row.placePrediction;
      if (!pred?.placeId) return null;
      const label = pred.structuredFormat?.mainText?.text ?? pred.text?.text ?? "";
      const detail = pred.structuredFormat?.secondaryText?.text ?? "";
      return { placeId: pred.placeId, label, detail };
    })
    .filter((item): item is PlaceSuggestion => item != null && item.label.length > 0);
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

function droppedPin(lat: number, lng: number, address: string | null): PlaceSearchResult {
  const label = address?.split(",")[0]?.trim();
  return {
    googlePlaceId: `geo:${lat.toFixed(5)},${lng.toFixed(5)}`,
    name: label || "Dropped pin",
    address,
    lat,
    lng,
    rating: null,
    userRatingsTotal: null,
    priceLevel: null,
    weekdayHours: [],
    openNow: null,
    website: null,
    phone: null,
    googleMapsUrl: null,
    types: [],
    source: "google",
  };
}

async function reverseLabel(lat: number, lng: number): Promise<string | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    const response = await fetch(url, {
      headers: { "User-Agent": "Via-MX-Mobile/1.0", Accept: "application/json" },
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { display_name?: string };
    return payload.display_name ?? null;
  } catch {
    return null;
  }
}

/** Nearest place at a map coordinate (for long-press add). */
export async function nearbyPlace(lat: number, lng: number): Promise<PlaceSearchResult> {
  const key = googleMapsApiKey();
  if (!key) {
    return droppedPin(lat, lng, null);
  }
  const response = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: placesHeaders(key, SEARCH_MASK, true),
    body: JSON.stringify({
      maxResultCount: 1,
      rankPreference: "DISTANCE",
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: 80,
        },
      },
    }),
  });
  if (response.ok) {
    const payload = (await response.json()) as { places?: GooglePlace[] };
    const raw = payload.places?.[0];
    const place = raw ? mapGooglePlace(raw) : null;
    if (place && distanceMeters({ lat, lng }, place) <= 80) {
      return place;
    }
  }
  const address = await reverseLabel(lat, lng);
  return droppedPin(lat, lng, address);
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
