import "server-only";

import { ownLists } from "@via-mx/shared/domain/trip-places";
import { EVERYWHERE } from "@via-mx/shared/domain/filing";

import type { Actor } from "@/lib/auth/context";
import { LIST_COLORS } from "@/lib/demo/constants";
import { DomainError } from "@/lib/domain/errors";
import { addPlace, createList, deleteOwnedList, deleteOwnedPlace, fileAddedPlaces, loadSnapshot } from "@/lib/domain/service";
import type { PlaceSearchResult } from "@/lib/domain/types";
import { ensureEverywhere } from "@/lib/everywhere/service";
import { findPlaceIds, lookupImportedPlace } from "@/lib/google/places";
import { findMatch } from "@/lib/import/candidates";
import { cidFromUrl, IMPORT_BATCH, judgeMatch, MATCH_BATCH, type ImportItem, type ImportResult, type RowMatch, type SavedRow } from "@/lib/import/google-lists";
import { allowImportLookup } from "@/lib/places/allowance";

function atMost<T>(items: T[], limit: number): T[] {
  if (!Array.isArray(items) || items.length === 0) throw new DomainError("INVALID", "Choose at least one place.");
  if (items.length > limit) throw new DomainError("INVALID", `Send at most ${limit} places at a time.`);
  return items;
}

function droppedPin(row: SavedRow, at: { lat: number; lng: number }): PlaceSearchResult {
  return {
    googlePlaceId: `geo:${at.lat.toFixed(5)},${at.lng.toFixed(5)}`,
    name: row.name,
    address: null,
    ...at,
    rating: null,
    userRatingsTotal: null,
    priceLevel: null,
    weekdayHours: [],
    openNow: null,
    website: null,
    phone: null,
    googleMapsUrl: row.url,
    types: [],
    source: "google",
  };
}

/** Finds each saved place on Google. With no map, a place counts as saved if any of your maps has it. Nothing is added here. */
export async function matchRows(actor: Actor, mapId: string | null, rows: SavedRow[]): Promise<RowMatch[]> {
  atMost(rows, MATCH_BATCH);
  const snapshot = mapId ? await loadSnapshot(actor.repo, actor.userId, mapId) : null;
  const places = snapshot?.places ?? (await actor.repo.placesForOwner(actor.userId));
  const map = snapshot?.map;
  const centre = map && (map.centerLat || map.centerLng) ? { lat: map.centerLat, lng: map.centerLng } : null;
  const savedIds = new Set(places.map((place) => place.googlePlaceId));
  const savedCids = new Set(places.map((place) => cidFromUrl(place.googleMapsUrl)));
  const saved: RowMatch = { status: "saved", options: [], reason: mapId ? "Already on this map" : "Already saved" };

  return Promise.all(
    rows.map(async (row): Promise<RowMatch> => {
      if (row.cid && savedCids.has(row.cid)) return saved;
      let match: RowMatch;
      if (row.name === "Dropped pin" && row.position) {
        match = judgeMatch({ ...row, cid: null }, [droppedPin(row, row.position)], centre);
      } else {
        try {
          match = await findMatch(row, centre, {
            findIds: (query, near, maxResults) => findPlaceIds({ query, lat: near?.lat, lng: near?.lng, maxResults }),
            details: lookupImportedPlace,
            allow: () => allowImportLookup(actor.userId),
          });
        } catch (error) {
          console.error(error);
          return { status: "failed", options: [], reason: "Google didn't answer" };
        }
      }
      return match.status === "matched" && savedIds.has(match.options[0].googlePlaceId) ? saved : match;
    }),
  );
}

/** Longer links are not worth losing the place over. */
function shortLink(url: string | null, limit: number): string | null {
  return url && url.length <= limit ? url : null;
}

/** Adds chosen places to a list of the same name, making it if needed. Reports what was saved even if some fail. */
export async function importPlaces(
  actor: Actor,
  input: { mapId: string; listId: string | null; listName: string; items: ImportItem[] },
): Promise<ImportResult> {
  atMost(input.items, IMPORT_BATCH);
  const mapId = input.mapId === EVERYWHERE ? await ensureEverywhere(actor) : input.mapId;
  const { lists: shown, places } = await loadSnapshot(actor.repo, actor.userId, mapId);
  const lists = ownLists(shown);
  const name = input.listName.trim().slice(0, 40) || "Imported";
  const existing = lists.find((list) => (input.listId ? list.id === input.listId : list.name.toLowerCase() === name.toLowerCase()));
  const list =
    existing ??
    (await createList(actor.repo, actor.userId, {
      mapId,
      name,
      emoji: "pin",
      color: LIST_COLORS[lists.length % LIST_COLORS.length].value,
    }));
  const savedIds = new Set(places.map((place) => place.googlePlaceId));
  const result: ImportResult = { mapId, listId: list.id, listCreated: !existing, placeIds: [], failed: [] };
  for (const { place, note } of input.items) {
    if (savedIds.has(place.googlePlaceId)) continue;
    savedIds.add(place.googlePlaceId);
    try {
      const added = await addPlace(actor.repo, actor.userId, {
        listId: list.id,
        googlePlaceId: place.googlePlaceId,
        name: place.name.slice(0, 120),
        address: place.address?.slice(0, 200),
        lat: place.lat,
        lng: place.lng,
        rating: place.rating,
        userRatingsTotal: place.userRatingsTotal,
        priceLevel: place.priceLevel,
        weekdayHours: place.weekdayHours,
        openNow: place.openNow,
        website: shortLink(place.website, 300),
        phone: place.phone,
        googleMapsUrl: shortLink(place.googleMapsUrl, 400),
        personalNotes: note?.slice(0, 4000),
        tags: place.types,
        primaryType: place.primaryType,
        servesBeer: place.servesBeer,
        servesWine: place.servesWine,
        servesBreakfast: place.servesBreakfast,
        servesLunch: place.servesLunch,
        servesDinner: place.servesDinner,
        servesBrunch: place.servesBrunch,
        // Not asked for, to keep the lookup cheap. A missing answer would trigger a second paid one.
        servesVegetarianFood: place.servesVegetarianFood ?? false,
        servesCocktails: place.servesCocktails,
      });
      result.placeIds.push(added.id);
    } catch (error) {
      console.error(error);
      result.failed.push(place.name);
    }
  }
  const filed = await fileAddedPlaces(actor.repo, actor.userId, mapId, result.placeIds);
  // One your city already had is not this import's to undo.
  result.placeIds = result.placeIds.filter((id) => (filed[id] ?? id) === id);
  return result;
}

/** Removes only what an import added. Lists it made go too, unless something else is in them now. */
export async function undoImport(actor: Actor, input: { mapId: string; placeIds: string[]; listIds: string[] }): Promise<void> {
  const before = await loadSnapshot(actor.repo, actor.userId, input.mapId);
  const imported = new Set(input.placeIds);
  for (const place of before.places) {
    if (imported.has(place.id)) await deleteOwnedPlace(actor.repo, actor.userId, place.id);
  }
  for (const list of before.lists) {
    const empty = !before.places.some((place) => place.listId === list.id && !imported.has(place.id));
    if (input.listIds.includes(list.id) && empty) await deleteOwnedList(actor.repo, actor.userId, list.id);
  }
}
