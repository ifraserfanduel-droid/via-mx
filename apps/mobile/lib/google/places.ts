import type { PlaceSearchResult } from "@via-mx/shared/domain/types";

import { placeLookup } from "@/lib/web-api";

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

export type PlaceSuggestion = { placeId: string; label: string; detail: string };

export async function autocompletePlaces(input: {
  input: string;
  lat?: number;
  lng?: number;
}): Promise<PlaceSuggestion[]> {
  const text = input.input.trim();
  if (text.length < 2) return [];
  const { suggestions } = await placeLookup<{ suggestions: PlaceSuggestion[] }>({
    kind: "autocomplete",
    query: text,
    lat: input.lat,
    lng: input.lng,
  });
  return suggestions;
}

/** Towns and cities matching a name, each with its region and country. */
export async function searchCities(name: string): Promise<PlaceSuggestion[]> {
  const { suggestions } = await placeLookup<{ suggestions: PlaceSuggestion[] }>({ kind: "cities", query: name });
  return suggestions;
}

export async function cityCentre(placeId: string): Promise<{ lat: number; lng: number } | null> {
  const { centre } = await placeLookup<{ centre: { lat: number; lng: number } | null }>({ kind: "city", placeId });
  return centre;
}

export async function searchPlaces(input: PlaceSearchInput): Promise<PlaceSearchResult[]> {
  const { results } = await placeLookup<{ results: PlaceSearchResult[] }>({ kind: "search", ...input });
  return results;
}

/** Nearest place at a map coordinate (for long-press add). */
export async function nearbyPlace(lat: number, lng: number): Promise<PlaceSearchResult> {
  const { place } = await placeLookup<{ place: PlaceSearchResult }>({ kind: "nearby", lat, lng });
  return place;
}

export async function lookupPlace(googlePlaceId: string): Promise<PlaceSearchResult | null> {
  const { place } = await placeLookup<{ place: PlaceSearchResult | null }>({ kind: "details", placeId: googlePlaceId });
  return place;
}
