import { viaMxAsk } from "@via-mx/shared/ai/via-mx-ask";
import type { PlaceNoteRecord, PlaceRecord, PlaceSourceRecord } from "@via-mx/shared/domain/types";

export { servesFood } from "@via-mx/shared/places/serves-food";

const MENU_HEADING = /^menu\s*(?::|\n)\s*/i;

export type PlaceMenu = { url: string | null; text: string | null };

export const isMenuNote = (note: Pick<PlaceNoteRecord, "body">) => MENU_HEADING.test(note.body.trim());
export const isMenuSource = (source: Pick<PlaceSourceRecord, "title">) => source.title?.trim().toLowerCase() === "menu";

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
  const ask = `find the current menu for ${place.name}${where} and save it on that place (place_id ${place.id}). Do not add the place again.`;
  return viaMxAsk({ title: mapTitle }, ask);
}
