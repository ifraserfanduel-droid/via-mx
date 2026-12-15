import "server-only";

import { placesApiKey } from "@/lib/env";

export interface GoogleReviewSnippet {
  rating: number | null;
  text: string | null;
  relativePublishTimeDescription: string | null;
  authorName: string | null;
  authorUri: string | null;
}

export interface PlaceReviewsResult {
  googlePlaceId: string;
  rating: number | null;
  userRatingCount: number | null;
  googleMapsUri: string | null;
  reviews: GoogleReviewSnippet[];
  attribution: string;
}

interface GoogleReviewPayload {
  id?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  reviews?: {
    rating?: number;
    text?: { text?: string };
    relativePublishTimeDescription?: string;
    authorAttribution?: { displayName?: string; uri?: string };
  }[];
}

/**
 * Live Place Details (New) with reviews. Nothing is stored — the AI reads and
 * then calls add_source_verdict. Billed as Enterprise + Atmosphere when reviews
 * are requested.
 */
export async function fetchPlaceReviews(googlePlaceId: string): Promise<PlaceReviewsResult | null> {
  const id = googlePlaceId.trim();
  if (!id || id.startsWith("demo:") || id.startsWith("geo:")) return null;
  const key = placesApiKey();
  if (!key) return null;
  const response = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}`, {
    headers: {
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "id,rating,userRatingCount,reviews,googleMapsUri",
      Referer: process.env.NEXT_PUBLIC_APP_URL || "https://via-mx.vercel.app/",
    },
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Google Places returned ${response.status}: ${detail.slice(0, 240)}`);
  }
  const payload = (await response.json()) as GoogleReviewPayload;
  return {
    googlePlaceId: payload.id ?? id,
    rating: payload.rating ?? null,
    userRatingCount: payload.userRatingCount ?? null,
    googleMapsUri: payload.googleMapsUri ?? null,
    reviews: (payload.reviews ?? []).slice(0, 5).map((review) => ({
      rating: review.rating ?? null,
      text: review.text?.text?.trim() || null,
      relativePublishTimeDescription: review.relativePublishTimeDescription ?? null,
      authorName: review.authorAttribution?.displayName ?? null,
      authorUri: review.authorAttribution?.uri ?? null,
    })),
    attribution: "Reviews from Google",
  };
}
