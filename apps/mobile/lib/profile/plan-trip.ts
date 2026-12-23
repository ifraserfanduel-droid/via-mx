import { buildNewMap } from "@via-mx/shared/domain/atlas-mutations";
import { DomainError } from "@via-mx/shared/domain/errors";
import { nowIso } from "@via-mx/shared/domain/text";
import type { AtlasSnapshot, TasteProfile, TripBrief, TripPoint, TripStop, TripType, UserProfile } from "@via-mx/shared/domain/types";
import { normalizeTripBrief, TRIP_TYPES } from "@via-mx/shared/profile/model";
import { routeTitle, tripTypeEmoji } from "@via-mx/shared/trips/route";
import * as Crypto from "expo-crypto";

import { geocodeQuery } from "@/lib/geocode";
import { buildNewList, buildNewPlace } from "@via-mx/shared/domain/atlas-mutations";
import { insertList, insertMap, insertPlace, patchMap, touchMapUpdated } from "@/lib/atlas/writes";
import { loadAtlasSnapshot } from "@/lib/atlas/load-atlas";

export interface PlanStopInput {
  id?: string;
  name: string;
  startDate?: string;
  endDate?: string;
  stayName?: string;
}

export interface PlanTripInput {
  destination?: string;
  startDate?: string;
  endDate?: string;
  stay?: string;
  tripType?: string;
  arrival?: { place?: string; date?: string };
  departure?: { place?: string; date?: string };
  stops?: PlanStopInput[];
  tripVibe: string[];
  travelParty: string;
  mustDos: string;
  budget: string;
  pace: string;
  dietaryOverride: string[];
  extraNotes: string;
}

type CreateMapMutations = {
  createMap: (input: {
    title: string;
    kind: "trip" | "hometown";
    destination?: string | null;
    coverEmoji?: string | null;
    centerLat?: number;
    centerLng?: number;
  }) => Promise<{ ok: true; data: AtlasSnapshot } | { ok: false; error: string }>;
};

function pointOf(
  place: string,
  date: string | undefined,
  point: { lat: number; lng: number } | null,
): TripPoint | null {
  const name = place.trim();
  if (!name) return null;
  const next: TripPoint = { place: name };
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) next.date = date;
  if (point) {
    next.lat = point.lat;
    next.lng = point.lng;
  }
  return next;
}

function centroid(points: { lat: number; lng: number }[]): { lat: number; lng: number } | null {
  if (points.length === 0) return null;
  const lat = points.reduce((sum, point) => sum + point.lat, 0) / points.length;
  const lng = points.reduce((sum, point) => sum + point.lng, 0) / points.length;
  return { lat, lng };
}

async function buildRoute(profile: UserProfile, input: PlanTripInput) {
  const named = (input.stops ?? [])
    .map((stop) => ({
      id: stop.id?.trim() || Crypto.randomUUID(),
      name: stop.name.trim(),
      startDate: stop.startDate?.trim() || undefined,
      endDate: stop.endDate?.trim() || undefined,
      stayName: stop.stayName?.trim() || undefined,
    }))
    .filter((stop) => stop.name);

  if (named.length === 0 && input.destination?.trim()) {
    named.push({
      id: Crypto.randomUUID(),
      name: input.destination.trim(),
      startDate: input.startDate?.trim() || undefined,
      endDate: input.endDate?.trim() || undefined,
      stayName: input.stay?.trim() || undefined,
    });
  }
  if (named.length === 0) throw new DomainError("INVALID", "Add a destination.");

  const first = named[0];
  const last = named[named.length - 1];
  const arrivalPlace = input.arrival?.place?.trim() || "";
  const departurePlace = input.departure?.place?.trim() || last.name;
  const queries = new Set<string>();
  for (const stop of named) queries.add(stop.name);
  if (arrivalPlace) queries.add(arrivalPlace);
  if (departurePlace) queries.add(departurePlace);
  for (const stop of named) {
    if (stop.stayName) queries.add(`${stop.stayName}, ${stop.name}`);
  }
  const located = new Map<string, { lat: number; lng: number } | null>();
  await Promise.all(
    [...queries].map(async (query) => {
      located.set(query.toLowerCase(), await geocodeQuery(query));
    }),
  );
  const pointFor = (query: string) => located.get(query.trim().toLowerCase()) ?? null;

  const stops: TripStop[] = named.map((stop) => {
    const point = pointFor(stop.name);
    const next: TripStop = { id: stop.id, name: stop.name };
    if (stop.startDate) next.startDate = stop.startDate;
    if (stop.endDate) next.endDate = stop.endDate;
    if (stop.stayName) next.stayName = stop.stayName;
    if (point) {
      next.lat = point.lat;
      next.lng = point.lng;
    }
    return next;
  });

  const arrival = arrivalPlace
    ? pointOf(arrivalPlace, input.arrival?.date, pointFor(arrivalPlace) ?? pointFor(first.name))
    : null;
  const departure = pointOf(
    departurePlace,
    input.departure?.date || last.endDate || last.startDate,
    pointFor(departurePlace) ?? pointFor(last.name),
  );
  const stays = stops.flatMap((stop) => {
    if (!stop.stayName) return [];
    const point =
      pointFor(`${stop.stayName}, ${stop.name}`) ??
      (stop.lat != null && stop.lng != null ? { lat: stop.lat, lng: stop.lng } : null);
    if (!point) return [];
    return [{ name: stop.stayName, lat: point.lat, lng: point.lng }];
  });
  const anchor = stays[0];
  const coords = [
    ...(arrival?.lat != null && arrival.lng != null ? [{ lat: arrival.lat, lng: arrival.lng }] : []),
    ...stops.flatMap((stop) => (stop.lat != null && stop.lng != null ? [{ lat: stop.lat, lng: stop.lng }] : [])),
    ...(departure?.lat != null && departure.lng != null ? [{ lat: departure.lat, lng: departure.lng }] : []),
  ];
  const center = centroid(coords);
  const names = stops.map((stop) => stop.name);
  const joined = names.join(", ");
  const tripType = (TRIP_TYPES as readonly string[]).includes(input.tripType ?? "")
    ? (input.tripType as TripType)
    : undefined;
  const brief: TripBrief = normalizeTripBrief({
    tripType,
    arrival: arrival ?? undefined,
    departure: departure ?? undefined,
    stops,
    stayName: anchor?.name || input.stay?.trim() || undefined,
    stayArea: first.name,
    stayLat: anchor?.lat ?? stops[0]?.lat,
    stayLng: anchor?.lng ?? stops[0]?.lng,
    travelParty: input.travelParty,
    tripVibe: input.tripVibe,
    budget: input.budget || profile.tasteProfile.budget,
    pace: input.pace || profile.tasteProfile.pace,
    mustDos: input.mustDos,
    dietaryOverride: input.dietaryOverride,
    extraNotes: input.extraNotes,
  });

  return {
    title: routeTitle(names),
    destination: joined.length <= 80 ? joined : names[0].slice(0, 80),
    startDate: input.startDate || arrival?.date || stops[0]?.startDate || null,
    endDate: input.endDate || departure?.date || stops[stops.length - 1]?.endDate || null,
    centerLat: center?.lat ?? 0,
    centerLng: center?.lng ?? 0,
    coverEmoji: tripTypeEmoji(tripType),
    brief,
    stays,
  };
}

async function pinStays(ownerId: string, mapId: string, stays: { name: string; lat: number; lng: number }[]) {
  if (stays.length === 0) return;
  let snapshot = await loadAtlasSnapshot(mapId);
  let list = snapshot.lists.find((item) => item.name === "Stay");
  if (!list) {
    const listId = Crypto.randomUUID();
    const record = buildNewList(listId, {
      mapId,
      name: "Stay",
      emoji: "hotel",
      color: "#8f6b4a",
      description: "Where you are staying.",
      sortOrder: snapshot.lists.length,
    });
    await insertList(record);
    await touchMapUpdated(mapId, ownerId);
    snapshot = await loadAtlasSnapshot(mapId);
    list = snapshot.lists.find((item) => item.id === listId) ?? snapshot.lists.find((item) => item.name === "Stay");
  }
  if (!list) return;
  const saved = new Set(snapshot.places.map((place) => place.name.toLowerCase()));
  for (const stay of stays) {
    if (saved.has(stay.name.toLowerCase())) continue;
    const place = buildNewPlace(Crypto.randomUUID(), mapId, ownerId, {
      listId: list.id,
      name: stay.name,
      lat: stay.lat,
      lng: stay.lng,
      icon: "hotel",
      personalNotes: "Where you are staying.",
      tags: ["stay"],
    });
    await insertPlace(place);
    saved.add(stay.name.toLowerCase());
  }
  await touchMapUpdated(mapId, ownerId);
}

export async function planTripForUser(
  ownerId: string,
  profile: UserProfile,
  input: PlanTripInput,
): Promise<AtlasSnapshot> {
  const built = await buildRoute(profile, input);
  const id = Crypto.randomUUID();
  const map = buildNewMap(ownerId, id, {
    title: built.title,
    kind: "trip",
    destination: built.destination,
    centerLat: built.centerLat,
    centerLng: built.centerLng,
    coverEmoji: built.coverEmoji,
  });
  await insertMap(map);
  await patchMap(ownerId, id, {
    startDate: built.startDate,
    endDate: built.endDate,
    tripBrief: built.brief,
    updatedAt: nowIso(),
  });
  await pinStays(ownerId, id, built.stays);
  return loadAtlasSnapshot(id);
}

function sameCity(value: string | null, city: string): boolean {
  return (value ?? "").trim().toLowerCase() === city.trim().toLowerCase();
}

export async function ensureHometownMap(
  ownerId: string,
  city: string,
  mutations: CreateMapMutations,
  center?: { lat: number; lng: number },
): Promise<string> {
  const maps = await import("@/lib/atlas/load-atlas").then((m) => m.listOwnedMaps(ownerId));
  const existing = maps.find(
    (map) => map.kind === "hometown" && (sameCity(map.destination, city) || sameCity(map.title, city)),
  );
  if (existing) return existing.id;
  const created = await mutations.createMap({
    title: city,
    kind: "hometown",
    destination: city,
    coverEmoji: "neighborhood",
    centerLat: center?.lat,
    centerLng: center?.lng,
  });
  if (!created.ok) throw new DomainError("DATABASE", created.error);
  return created.data.map.id;
}