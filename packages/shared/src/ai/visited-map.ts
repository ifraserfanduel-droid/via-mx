import type { ClientMap } from "../domain/types";

const PLACE_LIMIT = 40;

/**
 * Someone else's public map cannot be opened by your assistant, so the prompt is pointed at your own.
 * Only the place name is carried over, cleaned and shortened, because strangers write these fields.
 */
export function forVisitedMap(prompt: string, map: Pick<ClientMap, "title" | "destination">): string {
  const title = map.title.trim() || "this map";
  const place = (map.destination?.trim() || title).replace(/[^\p{L}\p{N} ,.'-]+/gu, " ").slice(0, PLACE_LIMIT).trim();
  const own = `my own Via-MX map for ${place} (ask before creating it)`;
  return [`my Via-MX map "${title}"`, `my map "${title}"`, `Via-MX map "${title}"`].reduce(
    (text, phrase) => text.split(phrase).join(own),
    prompt,
  );
}
