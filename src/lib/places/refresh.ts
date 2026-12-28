import type { AtlasRepository } from "@/lib/domain/repository";
import type { PlaceRecord, PlaceSearchResult } from "@/lib/domain/types";
import { parseWeekdayHours } from "@/lib/plan/hours";

/** Tags rather than a column, so every version of the app can already show and filter them. */
export const CLOSED_TAG = "permanently-closed";
export const PAUSED_TAG = "temporarily-closed";

const DAY = 24 * 60 * 60 * 1000;

export type PlaceChange = { place_id: string; name: string; change: string };

export type RefreshOutcome = {
  checked: number;
  /** Places still due a check after this run. */
  remaining: number;
  changes: PlaceChange[];
  limit_reached: boolean;
};

type Lookup = (googlePlaceId: string) => Promise<PlaceSearchResult | null>;

function statusTags(tags: readonly string[], status: string | null | undefined): string[] {
  const rest = tags.filter((tag) => tag !== CLOSED_TAG && tag !== PAUSED_TAG);
  if (status === "CLOSED_PERMANENTLY") return [...rest, CLOSED_TAG];
  if (status === "CLOSED_TEMPORARILY") return [...rest, PAUSED_TAG];
  return rest;
}

function describe(place: PlaceRecord, tags: readonly string[], hours: readonly string[]): string | null {
  const isNew = (tag: string) => tags.includes(tag) && !place.tags.includes(tag);
  if (isNew(CLOSED_TAG)) return "Permanently closed";
  if (isNew(PAUSED_TAG)) return "Temporarily closed";
  if (place.tags.some((tag) => tag === CLOSED_TAG || tag === PAUSED_TAG) && tags.length < place.tags.length) return "Open again";
  if (place.weekdayHours.length > 0 && hours.length > 0 && hours.join("|") !== place.weekdayHours.join("|")) {
    return `Usual hours changed to ${hours.join("; ")}`;
  }
  return null;
}

/** Checks the longest-unchecked places with Google, saves what changed, and updates the given records to match. */
export async function refreshPlaces(
  repo: Pick<AtlasRepository, "patchPlace">,
  places: readonly PlaceRecord[],
  options: { limit: number; maxAgeDays: number; lookup: Lookup; allow: () => Promise<boolean>; now?: Date },
): Promise<RefreshOutcome> {
  const now = options.now ?? new Date();
  const checkedAt = (place: PlaceRecord) => (place.hoursFetchedAt && Date.parse(place.hoursFetchedAt)) || 0;
  const due = places
    .filter((place) => place.googlePlaceId && !/^(demo|geo):/.test(place.googlePlaceId))
    .filter((place) => now.getTime() - checkedAt(place) > options.maxAgeDays * DAY)
    .sort((a, b) => checkedAt(a) - checkedAt(b));
  const outcome: RefreshOutcome = { checked: 0, remaining: due.length, changes: [], limit_reached: false };
  for (const place of due.slice(0, options.limit)) {
    if (!(await options.allow().catch(() => false))) {
      outcome.limit_reached = true;
      break;
    }
    let found: PlaceSearchResult | null;
    try {
      found = await options.lookup(place.googlePlaceId!);
    } catch {
      continue;
    }
    outcome.checked += 1;
    outcome.remaining -= 1;
    const stamp = now.toISOString();
    if (!found) {
      await repo.patchPlace(place.id, { hoursFetchedAt: stamp });
      outcome.changes.push({ place_id: place.id, name: place.name, change: "No longer found on Google. It may have moved or closed" });
      continue;
    }
    const hours = found.weekdayHours.length > 0 ? found.weekdayHours : place.weekdayHours;
    const tags = statusTags(place.tags, found.businessStatus);
    const change = describe(place, tags, hours);
    if (change) outcome.changes.push({ place_id: place.id, name: place.name, change });
    const patch = {
      weekdayHours: hours,
      openingPeriods: parseWeekdayHours(hours),
      hoursFetchedAt: stamp,
      tags,
      ...(change ? { updatedAt: stamp } : {}),
    };
    await repo.patchPlace(place.id, patch);
    Object.assign(place, patch);
  }
  return outcome;
}
