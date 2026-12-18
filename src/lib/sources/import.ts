import "server-only";

import type { PlaceSearchResult } from "@/lib/domain/types";
import { searchPlaces } from "@/lib/google/places";

import { previewLink, type LinkPreview } from "@/lib/sources/fetch";
import { guessPlaceQuery } from "@/lib/sources/link";

export async function previewImportedLink(raw: string): Promise<{
  preview: LinkPreview;
  query: string | null;
  results: PlaceSearchResult[];
}> {
  const preview = await previewLink(raw);
  const query =
    guessPlaceQuery(preview.title) ||
    guessPlaceQuery(preview.snippet) ||
    guessPlaceQuery(preview.siteName) ||
    null;
  if (!query) return { preview, query: null, results: [] };
  const found = await searchPlaces({ query, maxResults: 5 });
  return { preview, query, results: found.results };
}
