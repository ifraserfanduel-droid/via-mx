import type { ClientMap } from "../domain/types";

const MAX_LABEL = 60;

/**
 * The whole prompt a person sees: which connector, which map, and what they want.
 * How to do it (taste, sources, menus, pins) lives on the server, in start_request and the AI guide.
 */
export function viaMxAsk(map: Pick<ClientMap, "title">, request: string): string {
  const name = map.title.trim() || "this map";
  return `Use the Via-MX connector with my map "${name}": ${request.trim().replace(/\s+/g, " ")}`;
}

/** Names the button behind a search, so each place it adds can say what it was for. Typed questions stay unlabelled. */
export function withSearchLabel(prompt: string, label: string): string {
  const clean = label.replace(/["\s]+/g, " ").trim().slice(0, MAX_LABEL).replace(/[.\s]+$/, "");
  return clean ? `${prompt.trimEnd()} Search: ${clean}.` : prompt;
}
