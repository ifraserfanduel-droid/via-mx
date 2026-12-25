import type { PlaceRecord, PlaceSourceRecord } from "@via-mx/shared/domain/types";

import type { NoteView } from "./notes-for-place";

export type WhyAdded = { text: string; from: string | null; noteId: string | null };

export const sourceName = (source: PlaceSourceRecord) =>
  source.aiClientName || source.title || source.authorName || source.sourceType;

/** The reason shown first on a place: its research note, or else the earliest note about it. */
export function whyAdded(
  place: Pick<PlaceRecord, "researchNotes">,
  recorded: readonly NoteView[],
  placeSources: readonly PlaceSourceRecord[],
): WhyAdded | null {
  const research = place.researchNotes?.trim();
  const lead = research ? recorded.find((item) => item.note.body.trim() === research) : recorded[0];
  const text = research || lead?.note.body.trim();
  const source = lead?.sources[0] ?? placeSources[0];
  const from = source ? sourceName(source) : null;
  if (text) return { text, from, noteId: lead?.note.id ?? null };
  const snippet = source?.snippet?.trim();
  return snippet ? { text: snippet, from, noteId: null } : null;
}
