import type { PlaceRecord, PlaceSourceRecord } from "@via-mx/shared/domain/types";

export type PlaceLinks = { booking: string | null; website: string | null };

export const isBookingSource = (source: Pick<PlaceSourceRecord, "title">) => source.title?.trim().toLowerCase() === "booking";

/** Links come from an assistant or from Google, so only web links are kept. */
const webLink = (url: string | null | undefined) => (/^https?:\/\//i.test(url?.trim() ?? "") ? url!.trim() : null);

/** Where to book a place and its own website. The website is left out when it is the booking page. */
export function linksForPlace(
  place: Pick<PlaceRecord, "id" | "website">,
  sources: readonly Pick<PlaceSourceRecord, "placeId" | "title" | "url" | "createdAt">[],
): PlaceLinks {
  const booking =
    sources
      .filter((source) => source.placeId === place.id && isBookingSource(source))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((source) => webLink(source.url))
      .find(Boolean) ?? null;
  const website = webLink(place.website);
  return { booking, website: website === booking ? null : website };
}
