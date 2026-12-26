export type AskEvent = {
  kind: string;
  toolName: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

/** A longer gap than this between two added places means they came from different questions. */
export const SAME_ASK_MS = 30 * 60 * 1000;

function addedPlaceIds({ kind, toolName, metadata }: AskEvent): string[] {
  if (kind !== "mcp_action" || !metadata) return [];
  if (toolName === "add_place" && typeof metadata.place_id === "string") return [metadata.place_id];
  if (toolName === "bulk_add_places" && Array.isArray(metadata.place_ids)) return metadata.place_ids.map(String);
  return [];
}

/** The places an assistant added for the most recent question that led to any. */
export function latestAskPlaceIds(events: readonly AskEvent[]): string[] {
  const newestFirst = [...events].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const ids: string[] = [];
  let lastAdd = 0;
  for (const event of newestFirst) {
    const at = Date.parse(event.createdAt);
    if (ids.length > 0 && (event.kind === "prompt_launched" || lastAdd - at > SAME_ASK_MS)) break;
    const added = addedPlaceIds(event);
    if (added.length === 0) continue;
    ids.push(...added);
    lastAdd = at;
  }
  return ids;
}
