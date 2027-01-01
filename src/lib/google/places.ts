import "server-only";

import { everydayCityName, type OsmAddress } from "@/lib/places/city-name";
import { findDemoPlace, nearestDemoPlace, searchDemoCatalog, toSearchResult } from "@/lib/demo/catalog";
import { distanceMeters } from "@/lib/domain/text";
import type { PlacePhotoRef, PlaceSearchResult } from "@/lib/domain/types";
import { placesApiKey } from "@/lib/env";
import { localHours } from "@/lib/google/local-hours";
import { photoRefsFromJson } from "@/lib/google/photo-refs";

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
  currentOpeningHours?: { openNow?: boolean; weekdayDescriptions?: string[] };
  utcOffsetMinutes?: number;
  businessStatus?: string;
  googleMapsUri?: string;
  types?: string[];
  primaryType?: string;
  addressComponents?: { longText?: string; types?: string[] }[];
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
  photos?: { name?: string; authorAttributions?: { displayName?: string; uri?: string; photoUri?: string }[] }[];
}

export interface PlaceSuggestion {
  placeId: string;
  label: string;
  detail: string;
}

export interface PlacePreview {
  place: PlaceSearchResult;
  photos: PlacePhotoRef[];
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
  "places.utcOffsetMinutes",
  "places.businessStatus",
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

/** The fields an imported place needs. Leaving out meals and drinks keeps each lookup at half the price. */
const IMPORT_MASK = SEARCH_MASK.replaceAll("places.", "")
  .split(",")
  .filter((field) => !field.startsWith("serves"))
  .concat("addressComponents")
  .join(",");

const DETAIL_MASK = `${SEARCH_MASK.replaceAll("places.", "")},photos`;

function placesReferer(): string {
  return process.env.NEXT_PUBLIC_APP_URL || "https://via-mx.vercel.app/";
}

function placesHeaders(key: string, fieldMask: string, json = false): HeadersInit {
  return {
    ...(json ? { "Content-Type": "application/json" } : {}),
    "X-Goog-Api-Key": key,
    "X-Goog-FieldMask": fieldMask,
    Referer: placesReferer(),
  };
}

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
        "Google Places is not configured. These results are from the built-in Via-MX demo catalog.",
    };
  }
  const results = await searchGoogle(key, input);
  return { results, source: "google" };
}

/** Google place ids for a name, best match first. Google does not charge when only ids are asked for. */
export async function findPlaceIds(input: { query: string; lat?: number; lng?: number; maxResults: number }): Promise<string[]> {
  const key = placesApiKey();
  if (!key) return searchDemoCatalog(input).map((place) => place.googlePlaceId);
  const body: Record<string, unknown> = { textQuery: input.query, pageSize: input.maxResults };
  if (input.lat != null && input.lng != null) {
    body.locationBias = { circle: { center: { latitude: input.lat, longitude: input.lng }, radius: 8000 } };
  }
  const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: placesHeaders(key, "places.id", true),
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = (await response.json()) as { places?: { id?: string }[] };
  return (payload.places ?? []).flatMap((place) => (place.id ? [place.id] : []));
}

/** Details for one place being imported, without the dearer meal and drink fields. */
export async function lookupImportedPlace(googlePlaceId: string): Promise<PlaceSearchResult | null> {
  return lookupExternalPlace(googlePlaceId, IMPORT_MASK);
}

export async function lookupExternalPlace(googlePlaceId: string, fieldMask: string = DETAIL_MASK): Promise<PlaceSearchResult | null> {
  const demo = findDemoPlace(googlePlaceId);
  if (demo) return toSearchResult(demo);
  const key = placesApiKey();
  if (!key) return null;
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
    headers: placesHeaders(key, fieldMask),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const place = (await response.json()) as GooglePlace;
  return mapGooglePlace(place);
}

export async function previewPlace(googlePlaceId: string): Promise<PlacePreview | null> {
  const demo = findDemoPlace(googlePlaceId);
  if (demo) return { place: toSearchResult(demo), photos: [] };
  const place = await lookupExternalPlace(googlePlaceId);
  if (!place) return null;
  const key = placesApiKey();
  if (!key) return { place, photos: [] };
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
    headers: placesHeaders(key, "photos"),
  });
  if (!response.ok) return { place, photos: [] };
  const payload = (await response.json()) as GooglePlace;
  return { place, photos: photosFromGoogle(payload.photos) };
}

export async function autocompletePlaces(input: {
  input: string;
  lat?: number;
  lng?: number;
  /** Towns and cities anywhere, instead of places to visit nearby. */
  citiesOnly?: boolean;
}): Promise<PlaceSuggestion[]> {
  const text = input.input.trim();
  if (text.length < 2) return [];
  const key = placesApiKey();
  if (!key) {
    return searchDemoCatalog({
      query: text,
      lat: input.lat,
      lng: input.lng,
      maxResults: 6,
    }).map((place) => ({
      placeId: place.googlePlaceId,
      label: place.name,
      detail: place.address ?? "",
    }));
  }
  const body: Record<string, unknown> = { input: text };
  if (input.citiesOnly) body.includedPrimaryTypes = ["(cities)"];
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
    headers: placesHeaders(key, "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat", true),
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = (await response.json()) as {
    suggestions?: {
      placePrediction?: {
        placeId?: string;
        text?: { text?: string };
        structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
      };
    }[];
  };
  const suggestions: PlaceSuggestion[] = [];
  for (const item of payload.suggestions ?? []) {
    const prediction = item.placePrediction;
    const placeId = prediction?.placeId;
    const label = prediction?.structuredFormat?.mainText?.text || prediction?.text?.text;
    if (!placeId || !label) continue;
    suggestions.push({
      placeId,
      label,
      detail: prediction?.structuredFormat?.secondaryText?.text ?? "",
    });
    if (suggestions.length >= 6) break;
  }
  return suggestions;
}

/** The middle of a city picked from the suggestions. */
export async function cityCentre(googlePlaceId: string): Promise<{ lat: number; lng: number } | null> {
  const key = placesApiKey();
  if (!key) return null;
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`, {
    headers: placesHeaders(key, "location"),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) return null;
  const { location } = (await response.json()) as GooglePlace;
  if (location?.latitude == null || location.longitude == null) return null;
  return { lat: location.latitude, lng: location.longitude };
}

export async function nearbyPlace(lat: number, lng: number): Promise<PlacePreview> {
  const key = placesApiKey();
  if (!key) {
    return { place: nearestDemoPlace(lat, lng, 120) ?? droppedPin(lat, lng, null, "demo"), photos: [] };
  }
  const response = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: placesHeaders(key, `${SEARCH_MASK},places.photos`, true),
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
      return { place, photos: photosFromGoogle(raw?.photos) };
    }
  }
  return { place: droppedPin(lat, lng, await reverseLabel(lat, lng), "google"), photos: [] };
}

async function reverseLabel(lat: number, lng: number): Promise<string | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("lat", String(lat));
    url.searchParams.set("lon", String(lng));
    const response = await fetch(url, {
      headers: { "User-Agent": "Via-MX/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { display_name?: string };
    return payload.display_name?.trim() || null;
  } catch {
    return null;
  }
}

function droppedPin(lat: number, lng: number, address: string | null, source: "google" | "demo"): PlaceSearchResult {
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
    source,
  };
}

function photosFromGoogle(photos: GooglePlace["photos"]): PlacePhotoRef[] {
  return (
    photoRefsFromJson(
      (photos ?? []).map((photo) => ({
        name: photo.name,
        attributions: (photo.authorAttributions ?? []).map((author) => ({
          displayName: author.displayName,
          uri: author.uri,
          photoUri: author.photoUri,
        })),
      })),
    ) ?? []
  );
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
    headers: placesHeaders(key, SEARCH_MASK, true),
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

export async function geocodeQuery(query: string): Promise<{ lat: number; lng: number } | null> {
  const text = query.trim();
  if (!text) return null;
  const key = placesApiKey();
  if (key) {
    try {
      const response = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: placesHeaders(key, "places.location", true),
        body: JSON.stringify({ textQuery: text, pageSize: 1 }),
        signal: AbortSignal.timeout(8000),
      });
      if (response.ok) {
        const payload = (await response.json()) as { places?: GooglePlace[] };
        const location = payload.places?.[0]?.location;
        if (location?.latitude != null && location.longitude != null) {
          return { lat: location.latitude, lng: location.longitude };
        }
      }
    } catch {
      // Nominatim covers a missing, restricted, or empty Places response.
    }
  }
  return (await geocodeWithNominatim(text)) ?? knownCity(text);
}

const KNOWN_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: "rome", lat: 41.9028, lng: 12.4964 },
  { name: "florence", lat: 43.7696, lng: 11.2558 },
  { name: "naples", lat: 40.8518, lng: 14.2681 },
  { name: "amalfi", lat: 40.634, lng: 14.6027 },
  { name: "venice", lat: 45.4408, lng: 12.3155 },
  { name: "paris", lat: 48.8566, lng: 2.3522 },
];

function knownCity(query: string): { lat: number; lng: number } | null {
  const text = query.toLowerCase();
  const match = KNOWN_CITIES.find((city) => text === city.name || text.startsWith(`${city.name} `) || text.startsWith(`${city.name},`));
  return match ? { lat: match.lat, lng: match.lng } : null;
}

/** Names the city at a point. The position is rounded to about 1 km before it leaves the server. */
export async function cityNameAt(lat: number, lng: number): Promise<string | null> {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  try {
    const url = new URL("https://nominatim.openstreetmap.org/reverse");
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("zoom", "10");
    url.searchParams.set("accept-language", "en");
    url.searchParams.set("lat", lat.toFixed(2));
    url.searchParams.set("lon", lng.toFixed(2));
    const response = await fetch(url, {
      headers: { "User-Agent": "Via-MX/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const { address } = (await response.json()) as { address?: OsmAddress };
    return everydayCityName(address);
  } catch {
    return null;
  }
}

async function geocodeWithNominatim(query: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = new URL("https://nominatim.openstreetmap.org/search");
    url.searchParams.set("format", "json");
    url.searchParams.set("limit", "1");
    url.searchParams.set("q", query);
    const response = await fetch(url, {
      headers: { "User-Agent": "Via-MX/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as { lat?: string; lon?: string }[];
    const lat = Number(payload[0]?.lat);
    const lng = Number(payload[0]?.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}

function addressPart(place: GooglePlace, type: string): string | null {
  return place.addressComponents?.find((part) => part.types?.includes(type))?.longText?.trim() || null;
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
    ...localHours(place.currentOpeningHours?.weekdayDescriptions, place.utcOffsetMinutes),
    businessStatus: place.businessStatus ?? null,
    website: place.websiteUri ?? null,
    phone: place.nationalPhoneNumber ?? null,
    googleMapsUrl: place.googleMapsUri ?? null,
    types: place.types ?? [],
    primaryType: place.primaryType ?? null,
    city: addressPart(place, "locality") ?? addressPart(place, "postal_town") ?? addressPart(place, "administrative_area_level_2"),
    country: addressPart(place, "country"),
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
