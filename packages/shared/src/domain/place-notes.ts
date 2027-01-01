import type { PlaceRecord } from "./types";

/** A note someone wrote on a place that others can also see. Yours, or one its writer chose to show. */
export interface PersonNote {
  placeId: string;
  body: string;
  mine: boolean;
  shared: boolean;
  /** Someone else is on the map, so there is a person to show it to. */
  hasOthers: boolean;
  by: string | null;
}

export function personNoteFromRow(row: Record<string, unknown>): PersonNote {
  return {
    placeId: String(row.place_id),
    body: String(row.body),
    mine: row.mine === true,
    shared: row.shared === true,
    hasOthers: row.has_others === true,
    by: typeof row.by === "string" && row.by.trim() ? row.by : null,
  };
}

/** Puts each person's note back on its place: yours to edit, other people's to read. */
export function withPersonNotes(places: PlaceRecord[], notes: readonly PersonNote[]): PlaceRecord[] {
  if (notes.length === 0) return places;
  return places.map((place) => {
    const here = notes.filter((note) => note.placeId === place.id);
    if (here.length === 0) return place;
    const mine = here.find((note) => note.mine);
    const others = here.filter((note) => !note.mine).map(({ by, body }) => ({ by, body }));
    return {
      ...place,
      ...(mine ? { personalNotes: mine.body } : {}),
      ...(mine?.hasOthers ? { sharesNotes: mine.shared } : {}),
      ...(others.length > 0 ? { othersNotes: others } : {}),
    };
  });
}

export const notesTitle = (by: string | null) => (by ? `${by}'s notes` : "Someone else's notes");
