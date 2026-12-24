import type { PlaceNoteRecord, PlaceRecord, PlaceSourceRecord } from "@via-mx/shared/domain/types";
import { FILTER_TAGS } from "@via-mx/shared/places/taxonomy";

const MENU_HEADING = /^menu\s*(?::|\n)\s*/i;
const FOOD_TAGS = new Set(
  FILTER_TAGS.filter((tag) => ["Food & Drink", "Dietary", "Cuisine", "Meal Time"].includes(tag.group)).map((tag) => tag.id),
).add("restaurant");

export type PlaceMenu = { url: string | null; text: string | null };

export const isMenuNote = (note: Pick<PlaceNoteRecord, "body">) => MENU_HEADING.test(note.body.trim());
export const isMenuSource = (source: Pick<PlaceSourceRecord, "title">) => source.title?.trim().toLowerCase() === "menu";
export const servesFood = (place: Pick<PlaceRecord, "tags">) => place.tags.some((tag) => FOOD_TAGS.has(tag));

const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);

/** The menu an assistant saved for a place. Links come from an assistant, so only web links are kept. */
export function menuForPlace(
  placeId: string,
  notes: readonly Pick<PlaceNoteRecord, "placeId" | "body" | "createdAt">[],
  sources: readonly Pick<PlaceSourceRecord, "placeId" | "title" | "url" | "snippet" | "createdAt">[],
): PlaceMenu | null {
  const note = notes.filter((item) => item.placeId === placeId && isMenuNote(item)).sort(newestFirst)[0];
  const saved = sources.filter((item) => item.placeId === placeId && isMenuSource(item)).sort(newestFirst);
  const url = saved.find((item) => /^https?:\/\//i.test(item.url ?? ""))?.url ?? null;
  const text = note?.body.trim().replace(MENU_HEADING, "").trim() || saved.find((item) => item.snippet?.trim())?.snippet?.trim() || null;
  return url || text ? { url, text } : null;
}

export function menuPrompt(place: Pick<PlaceRecord, "id" | "name" | "address">, mapTitle: string): string {
  const where = place.address ? ` (${place.address})` : "";
  return `Use the Via-MX connector (MCP) with my map "${mapTitle}". Find the current menu for ${place.name}${where}, already saved on that map with place_id ${place.id}. Use the place's own website where you can.

Then call add_place_note on that place_id with kind "research". Start the body with "Menu:" on its own line, then list the main dishes and drinks, one per line, each with its price and currency. Mark dishes that suit my dietary needs. Keep it under 1,800 characters. Finish with the date of the menu if it is shown. In sources, include the menu page with type "blog", title "Menu" and its url.

Do not add the place again. Never guess a dish or a price. If you cannot find a menu, tell me and save nothing.`;
}
