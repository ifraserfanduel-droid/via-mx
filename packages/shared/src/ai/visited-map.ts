import type { ClientMap } from "../domain/types";

const PLACE_LIMIT = 40;

function cleaned(value: string): string {
  return value.replace(/[^\p{L}\p{N} ,.'-]+/gu, " ").replace(/ {2,}/g, " ").slice(0, PLACE_LIMIT).trim();
}

/** A copy of someone else's map that is safe to build prompts from: owner-written text is cleaned or dropped. */
export function visitedMapForPrompts(map: ClientMap): ClientMap {
  const title = cleaned(map.title) || "this map";
  const destination = cleaned(map.destination ?? "") || title;
  return { ...map, title, destination, description: null, tripBrief: {} };
}

/**
 * Someone else's public map cannot be opened by your assistant, so the prompt is pointed at your own.
 * Only the place name is carried over, cleaned and shortened, because strangers write these fields.
 */
export function forVisitedMap(prompt: string, map: Pick<ClientMap, "title" | "destination">): string {
  const title = map.title.trim() || "this map";
  const place = cleaned(map.destination?.trim() || title);
  const own = `my own Via-MX map for ${place} (ask before creating it)`;
  return [`my Via-MX map "${title}"`, `my map "${title}"`, `Via-MX map "${title}"`].reduce(
    (text, phrase) => text.split(phrase).join(own),
    prompt,
  );
}
