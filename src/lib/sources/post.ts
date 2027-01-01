import "server-only";

import { ownLists } from "@via-mx/shared/domain/trip-places";
import { cityToStart, EVERYWHERE, mapForPlace } from "@via-mx/shared/domain/filing";
import { readPostText } from "@via-mx/shared/sources/post-places";

import type { Actor } from "@/lib/auth/context";
import { LIST_COLORS } from "@/lib/demo/constants";
import { DomainError } from "@/lib/domain/errors";
import { addPlace, createList, createMap, fileAddedPlaces, listOwnedMaps, loadSnapshot, saveImportedLink } from "@/lib/domain/service";
import type { PlaceSearchResult, SourceDraft } from "@/lib/domain/types";
import { ensureEverywhere } from "@/lib/everywhere/service";
import { findPlaceIds, lookupImportedPlace } from "@/lib/google/places";
import { allowImportLookup } from "@/lib/places/allowance";
import { previewLink } from "@/lib/sources/fetch";
import { canonicalSourceUrl, classifyLink } from "@/lib/sources/link";
import { chooseFound, type FiledPlace, type FoundPlace } from "@/lib/sources/post-match";

export const SAVED_POSTS_LIST = "Saved from posts";
const MOST_SAVED = 10;

export type PlaceToSave = PlaceSearchResult & { saveTo?: string };

export interface PostPlaces {
  link: string | null;
  places: FiledPlace[];
  /** The maps a place can be saved to instead. */
  choices: { id: string; title: string }[];
  /** Why nothing, or not everything, could be filled in. */
  note: string | null;
}

/** Finds the places named in text the person shared, and where each belongs. Nothing is saved here. */
export async function findPostPlaces(actor: Actor, openMapId: string | null, raw: string): Promise<PostPlaces> {
  const shared = raw.trim();
  if (!shared) throw new DomainError("INVALID", "Paste a link, a caption or a place name first.");
  const maps = await listOwnedMaps(actor.repo, actor.userId);
  const open = maps.find((map) => map.id === openMapId);
  if (openMapId && !open) throw new DomainError("NOT_FOUND", "Map not found.");
  const choices = maps.filter((map) => !map.isEverywhere && map.accessRole !== "viewer").map(({ id, title }) => ({ id, title }));
  let post = readPostText(shared);
  const link = canonicalSourceUrl(post.link);
  const type = link ? classifyLink(link) : null;
  if (link && post.places.length === 0 && type !== "tiktok" && type !== "instagram") {
    const page = await previewLink(link);
    post = { ...readPostText([page.title, page.snippet].filter(Boolean).join("\n")), link: post.link };
  }
  if (post.places.length === 0) return { link, places: [], choices, note: null };

  const centre = open && (open.centerLat || open.centerLng) ? { lat: open.centerLat, lng: open.centerLng } : null;
  let limited = false;
  const found = await Promise.all(
    post.places.map(async (place): Promise<FoundPlace | null> => {
      const query = [place.name, place.hint, post.area].filter(Boolean).join(" ");
      const near = post.area ? null : centre;
      // The place may be nowhere near the open city, so a miss is tried again across the world. Both are free.
      const nearby = near ? await findPlaceIds({ query, ...near, maxResults: 1 }) : [];
      const [id] = nearby.length > 0 ? nearby : await findPlaceIds({ query, maxResults: 1 });
      if (!id) return null;
      if (!(await allowImportLookup(actor.userId))) {
        limited = true;
        return null;
      }
      const match = await lookupImportedPlace(id);
      return match ? chooseFound(place, match) : null;
    }),
  );
  const seen = new Set<string>();
  const places: FiledPlace[] = [];
  for (const item of found) {
    if (!item || seen.has(item.place.googlePlaceId)) continue;
    seen.add(item.place.googlePlaceId);
    places.push({ ...item, saveTo: mapForPlace(item.place, maps, openMapId) ?? EVERYWHERE });
  }
  return { link, places, choices, note: limited ? "You've reached this month's limit for finding places in posts, so some are missing." : null };
}

/** Turns "Everywhere" and cities to start into maps, making each at most once. */
function mapFinder(actor: Actor, openMapId: string | null) {
  const started = new Map<string, Promise<string>>();
  return ({ saveTo, lat, lng, country }: PlaceToSave): Promise<string> => {
    const target = saveTo ?? openMapId ?? EVERYWHERE;
    const city = cityToStart(target);
    if (!city && target !== EVERYWHERE) return Promise.resolve(target);
    const key = city?.toLowerCase() ?? EVERYWHERE;
    const made =
      started.get(key) ??
      (city
        ? createMap(actor.repo, actor.userId, {
            title: city.slice(0, 80),
            kind: "hometown",
            destination: [city, country].filter(Boolean).join(", ").slice(0, 80),
            coverEmoji: "neighborhood",
            centerLat: lat,
            centerLng: lng,
          }).then((map) => map.id)
        : ensureEverywhere(actor));
    started.set(key, made);
    return made;
  };
}

/** Saves the places the person ticked, each on its own map and linked to the post. */
export async function savePostPlaces(
  actor: Actor,
  openMapId: string | null,
  input: { places: PlaceToSave[]; link?: string | null; listId?: string | null },
): Promise<{ saved: number; placeIds: string[]; openMapId: string }> {
  if (!Array.isArray(input.places) || input.places.length === 0) throw new DomainError("INVALID", "Choose at least one place.");
  if (input.places.length > MOST_SAVED) throw new DomainError("INVALID", `Save at most ${MOST_SAVED} places at a time.`);
  const mapFor = mapFinder(actor, openMapId);
  const link = canonicalSourceUrl(input.link);
  const source: SourceDraft | null = link ? { type: classifyLink(link), url: link, addedVia: "paste_link" } : null;
  const listOn = new Map<string, string>();
  const placeIds: string[] = [];
  const added = new Map<string, string[]>();
  for (const item of input.places) {
    const mapId = await mapFor(item);
    const listId = listOn.get(mapId) ?? (await listForPosts(actor, mapId, input.listId));
    listOn.set(mapId, listId);
    const { googlePlaceId, name, address, lat, lng } = item;
    const details = { googlePlaceId, name, address, lat, lng, listId };
    const place = source
      ? (await saveImportedLink(actor.repo, actor.userId, { mapId, source, ...details })).place
      : await addPlace(actor.repo, actor.userId, details);
    placeIds.push(place.id);
    added.set(mapId, [...(added.get(mapId) ?? []), place.id]);
  }
  const filed = Object.assign({}, ...(await Promise.all([...added].map(([mapId, ids]) => fileAddedPlaces(actor.repo, actor.userId, mapId, ids))))) as Record<string, string>;
  const used = [...listOn.keys()];
  return { saved: placeIds.length, placeIds: placeIds.map((id) => filed[id] ?? id), openMapId: openMapId && used.includes(openMapId) ? openMapId : used[0]! };
}

async function listForPosts(actor: Actor, mapId: string, chosen: string | null | undefined): Promise<string> {
  const { lists: shown } = await loadSnapshot(actor.repo, actor.userId, mapId);
  const lists = ownLists(shown);
  const list =
    lists.find((item) => item.id === chosen) ??
    lists.find((item) => item.name === SAVED_POSTS_LIST) ??
    (await createList(actor.repo, actor.userId, { mapId, name: SAVED_POSTS_LIST, emoji: "📍", color: LIST_COLORS[lists.length % LIST_COLORS.length].value }));
  return list.id;
}
