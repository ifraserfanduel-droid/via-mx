import type { NoteSourceLink, PlaceNoteRecord, PlaceSourceRecord } from "@via-mx/shared/domain/types";

export interface NoteView {
  note: PlaceNoteRecord;
  sources: PlaceSourceRecord[];
  missing: boolean;
}

export function notesForPlace(
  placeId: string,
  notes: PlaceNoteRecord[],
  sources: PlaceSourceRecord[],
  links: NoteSourceLink[],
): NoteView[] {
  const byId = new Map(sources.map((source) => [source.id, source]));
  return notes
    .filter((note) => note.placeId === placeId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((note) => {
      const attached = links
        .filter((link) => link.noteId === note.id)
        .flatMap((link) => {
          const source = byId.get(link.sourceId);
          return source ? [source] : [];
        });
      return { note, sources: attached, missing: attached.length === 0 };
    });
}