import type { PostPlace } from "@via-mx/shared/sources/post-places";

import type { PlaceSearchResult } from "@/lib/domain/types";
import { plainName } from "@/lib/import/google-lists";

export interface FoundPlace {
  /** The name as the post wrote it. */
  asked: string;
  place: PlaceSearchResult;
  /** Ticked for the person only when the name agrees. */
  sure: boolean;
}

/** A found place and where it will be saved: a map's id, Everywhere, or a city to start. */
export interface FiledPlace extends FoundPlace {
  saveTo: string;
}

const AREAS = new Set(["locality", "political", "country", "administrative_area_level_1", "administrative_area_level_2", "neighborhood", "route", "postal_town"]);

/** Keeps Google's answer when it fits what the post said. A guess from loose text needs the name to agree. */
export function chooseFound(asked: PostPlace, place: PlaceSearchResult): FoundPlace | null {
  if (place.types.some((type) => AREAS.has(type))) return null;
  const wanted = plainName(asked.name).replace(/^the/, "");
  const got = plainName(place.name).replace(/^the/, "");
  const sure = wanted === got || (Math.min(wanted.length, got.length) >= 4 && (got.startsWith(wanted) || wanted.startsWith(got)));
  return sure || asked.clear ? { asked: asked.name, place, sure } : null;
}
