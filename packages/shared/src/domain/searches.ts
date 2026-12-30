import type { ListRecord, PlaceRecord } from "./types";

/** One line of a map's AI history: a question that was sent, or something the assistant saved. */
export interface SearchEvent {
  kind: string;
  toolName: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

/** Something the traveler asked an assistant for, with the places it led to. */
export interface SearchGroup {
  id: string;
  label: string;
  placeIds: string[];
}

export const SEARCH_TITLE_LIMIT = 40;

/** Without titles, a longer gap than this between two saves means they came from different questions. */
export const SAME_SEARCH_MS = 30 * 60 * 1000;

const strings = (value: unknown) => (Array.isArray(value) ? value.map(String) : []);

export function cleanSearchTitle(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.replace(/["\s]+/g, " ").trim().slice(0, SEARCH_TITLE_LIMIT).trim() || null;
}

function foundPlaceIds({ kind, toolName, metadata }: SearchEvent, titled: boolean): string[] {
  if (kind !== "mcp_action" || !metadata) return [];
  if (toolName === "bulk_add_places") return [...strings(metadata.place_ids), ...(titled ? strings(metadata.found_ids) : [])];
  // A second source for a saved place only belongs to a search when the assistant says so.
  const counts = toolName === "add_place" || (toolName === "add_place_source" && titled);
  return counts && typeof metadata.place_id === "string" ? [metadata.place_id] : [];
}

/** Older saves have no title, so they take the name of the list most of their places are in. */
function listLabel(places: readonly PlaceRecord[], lists: readonly Pick<ListRecord, "id" | "name">[]): string {
  const counts = new Map<string, number>();
  for (const place of places) counts.set(place.listId, (counts.get(place.listId) ?? 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  return lists.find((list) => list.id === top)?.name.trim() || "Search";
}

/** What the traveler has asked for on this map, newest first. Searches with the same name are one search. */
export function searchGroups(
  events: readonly SearchEvent[],
  places: readonly PlaceRecord[],
  lists: readonly Pick<ListRecord, "id" | "name">[],
): SearchGroup[] {
  const byId = new Map(places.map((place) => [place.id, place]));
  const oldestFirst = [...events].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  const runs: { title: string | null; ids: string[]; last: number }[] = [];
  let open: (typeof runs)[number] | null = null;
  for (const event of oldestFirst) {
    if (event.kind === "prompt_launched") {
      open = null;
      continue;
    }
    const title = cleanSearchTitle(event.metadata?.search_title);
    const ids = foundPlaceIds(event, title !== null);
    if (ids.length === 0) continue;
    const at = Date.parse(event.createdAt);
    if (!open || open.title !== title || at - open.last > SAME_SEARCH_MS) {
      open = { title, ids: [], last: at };
      runs.push(open);
    }
    open.ids.push(...ids);
    open.last = at;
  }
  const groups = new Map<string, SearchGroup>();
  for (const run of runs.sort((a, b) => b.last - a.last)) {
    const saved = run.ids.map((id) => byId.get(id)).filter((place): place is PlaceRecord => !!place);
    if (saved.length === 0) continue;
    const label = run.title ?? listLabel(saved, lists);
    const id = label.toLowerCase();
    const group = groups.get(id) ?? { id, label, placeIds: [] };
    group.placeIds = [...new Set([...group.placeIds, ...saved.map((place) => place.id)])];
    groups.set(id, group);
  }
  return [...groups.values()];
}
