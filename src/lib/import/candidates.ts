import type { PlaceSearchResult } from "@/lib/domain/types";
import { judgeMatch, type RowMatch, type SavedRow } from "@/lib/import/google-lists";

const MOST_LOOKUPS = 3;

type Point = { lat: number; lng: number };

export interface CandidateSource {
  /** Free: asks Google only for ids, best match first. */
  findIds: (name: string, near: Point | null, limit: number) => Promise<string[]>;
  /** Paid: one call for each place. */
  details: (googlePlaceId: string) => Promise<PlaceSearchResult | null>;
  /** Counts one paid call, or refuses when the month's share is used up. */
  allow: () => Promise<boolean>;
}

/** Looks up as few places as it can: one when the saved link settles it, a few when the name could be shared. */
export async function findMatch(row: SavedRow, centre: Point | null, source: CandidateSource): Promise<RowMatch> {
  const ids = await source.findIds(row.name.slice(0, 200), row.position ?? centre, MOST_LOOKUPS);
  const found: PlaceSearchResult[] = [];
  for (const id of ids.slice(0, MOST_LOOKUPS)) {
    if (!(await source.allow())) {
      if (found.length === 0) return { status: "limit", options: [], reason: "Over this month's limit" };
      // Without the rest, another place with the same name could have been missed.
      return { status: "check", options: found, reason: "Might be a different place" };
    }
    const place = await source.details(id);
    if (!place) continue;
    found.push(place);
    const match = judgeMatch(row, found, centre);
    if (match.status === "matched" && (row.cid || row.position)) return match;
  }
  return judgeMatch(row, found, centre);
}
