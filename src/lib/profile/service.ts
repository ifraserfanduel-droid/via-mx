import "server-only";

import { randomUUID } from "node:crypto";

import { isCity } from "@via-mx/shared/domain/filing";

import type { Actor } from "@/lib/auth/context";
import { readDemoProfile, withDemoDb, writeDemoProfile } from "@/lib/demo/file-repo";
import { DomainError } from "@/lib/domain/errors";
import { addPlace, createList, createMap, loadBundle, saveMapRoute } from "@/lib/domain/service";
import type { AtlasBundle, ClientMap, DiscoverMap, MapRecord, TasteProfile, TripBrief, TripPoint, TripStop, TripType, UserProfile } from "@/lib/domain/types";
import { geocodeQuery } from "@/lib/google/places";
import { isSupabaseConfigured } from "@/lib/env";
import { emptyProfile, normalizeProfile, normalizeTaste, normalizeTripBrief, TRIP_TYPES } from "@/lib/profile/model";
import { routeTitle, tripTypeEmoji } from "@/lib/trips/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface SaveTasteInput {
  homeCity: string;
  taste: TasteProfile;
}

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

function missingColumn(error: { message?: string } | null): boolean {
  const message = error?.message?.toLowerCase() ?? "";
  return (
    message.includes("taste_profile") ||
    message.includes("trip_brief") ||
    message.includes("home_city") ||
    message.includes("discover_shared") ||
    message.includes("preferred_ai") ||
    message.includes("icon_mode")
  );
}

function profileFromRow(data: {
  home_city?: unknown;
  taste_profile?: unknown;
  onboarding_completed?: unknown;
  preferred_ai?: unknown;
  icon_mode?: unknown;
}) {
  return normalizeProfile({
    homeCity: data.home_city,
    tasteProfile: data.taste_profile,
    onboardingCompleted: data.onboarding_completed,
    preferredAi: data.preferred_ai,
    iconMode: data.icon_mode,
  });
}

async function loadProfileRow(
  fetchColumns: (columns: string) => Promise<{ data: unknown; error: { message?: string } | null }>,
  emptyOnMissing: boolean,
): Promise<UserProfile> {
  const attempts = [
    "home_city, taste_profile, onboarding_completed, preferred_ai, icon_mode",
    "home_city, taste_profile, onboarding_completed, preferred_ai",
    "home_city, taste_profile, onboarding_completed",
  ];
  let lastError: { message?: string } | null = null;
  for (const columns of attempts) {
    const result = await fetchColumns(columns);
    if (!result.error) return result.data ? profileFromRow(result.data as Parameters<typeof profileFromRow>[0]) : emptyProfile();
    lastError = result.error;
    const message = (result.error.message ?? "").toLowerCase();
    const dropped = columns.includes("icon_mode") ? "icon_mode" : columns.includes("preferred_ai") ? "preferred_ai" : "";
    if (!dropped || !message.includes(dropped)) break;
  }
  if (lastError && emptyOnMissing && missingColumn(lastError)) return emptyProfile();
  throw new DomainError("DATABASE", lastError?.message ?? "Could not load the profile.");
}

async function writeProfileRow(
  update: (payload: Record<string, unknown>) => Promise<{ error: { message?: string } | null }>,
  saved: UserProfile,
  options?: { requirePreferred?: boolean; requireIcon?: boolean },
): Promise<void> {
  const base = {
    home_city: saved.homeCity,
    taste_profile: saved.tasteProfile,
    onboarding_completed: saved.onboardingCompleted,
  };
  let payload: Record<string, unknown> = { ...base, preferred_ai: saved.preferredAi, icon_mode: saved.iconMode };
  let { error } = await update(payload);
  if (error && (error.message ?? "").toLowerCase().includes("icon_mode")) {
    if (options?.requireIcon) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261215120000_profile_icon_mode.sql before saving an icon style.");
    }
    payload = { ...base, preferred_ai: saved.preferredAi };
    ({ error } = await update(payload));
  }
  if (error && (error.message ?? "").toLowerCase().includes("preferred_ai")) {
    if (options?.requirePreferred) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261213140000_ai_assistant_history.sql before saving a preferred AI.");
    }
    ({ error } = await update(base));
  }
  if (error) {
    if (missingColumn(error)) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261213110000_taste_profile_and_trip_brief.sql before saving a taste profile.");
    }
    throw new DomainError("DATABASE", error.message ?? "Could not save the profile.");
  }
}

export async function loadProfile(actor: Actor): Promise<UserProfile> {
  if (actor.mode === "demo") return readDemoProfile();
  const supabase = await createClient();
  return loadProfileRow(async (columns) => {
    const result = await supabase.from("profiles").select(columns).eq("id", actor.userId).maybeSingle();
    return { data: result.data, error: result.error };
  }, true);
}

export async function loadProfileForUser(userId: string): Promise<UserProfile> {
  if (!isSupabaseConfigured()) return readDemoProfile();
  const admin = createAdminClient();
  return loadProfileRow(async (columns) => {
    const result = await admin.from("profiles").select(columns).eq("id", userId).maybeSingle();
    return { data: result.data, error: result.error };
  }, false);
}

async function persistProfile(actor: Actor, profile: UserProfile, options?: { requirePreferred?: boolean; requireIcon?: boolean }): Promise<UserProfile> {
  const saved = normalizeProfile(profile);
  if (actor.mode === "demo") return writeDemoProfile(saved);
  const supabase = await createClient();
  await writeProfileRow(
    async (payload) => {
      const result = await supabase.from("profiles").update(payload).eq("id", actor.userId);
      return { error: result.error };
    },
    saved,
    options,
  );
  return saved;
}

export async function saveProfileForUser(userId: string, profile: UserProfile): Promise<UserProfile> {
  const saved = normalizeProfile(profile);
  if (!isSupabaseConfigured()) return writeDemoProfile(saved);
  const admin = createAdminClient();
  await writeProfileRow(async (payload) => {
    const result = await admin.from("profiles").update(payload).eq("id", userId);
    return { error: result.error };
  }, saved);
  return saved;
}

export async function saveIconMode(actor: Actor, iconMode: UserProfile["iconMode"]): Promise<UserProfile> {
  const current = await loadProfile(actor);
  if (actor.mode === "demo") return { ...current, iconMode };
  return persistProfile(actor, { ...current, iconMode }, { requireIcon: true });
}

export async function savePreferredAi(actor: Actor, preferredAi: UserProfile["preferredAi"]): Promise<UserProfile> {
  const current = await loadProfile(actor);
  return persistProfile(actor, { ...current, preferredAi }, { requirePreferred: true });
}

function sameCity(value: string | null, city: string): boolean {
  return (value ?? "").trim().toLowerCase() === city.trim().toLowerCase();
}

async function ensureHometown(actor: Actor, city: string): Promise<string> {
  const maps = await actor.repo.listMaps(actor.userId);
  const existing = maps.find(
    (map) => isCity(map) && (sameCity(map.destination, city) || sameCity(map.title, city)),
  );
  if (existing) return existing.id;
  const created = await createMap(actor.repo, actor.userId, {
    title: city,
    kind: "hometown",
    destination: city,
    coverEmoji: "neighborhood",
  });
  return created.id;
}

export async function saveTaste(actor: Actor, input: SaveTasteInput): Promise<{ profile: UserProfile; bundle: AtlasBundle }> {
  const homeCity = input.homeCity.trim();
  if (!homeCity) throw new DomainError("INVALID", "Add your home city to finish.");
  const existing = await loadProfile(actor);
  const profile = await persistProfile(actor, {
    homeCity,
    tasteProfile: normalizeTaste({ declinedSuggestions: existing.tasteProfile.declinedSuggestions, ...input.taste }),
    onboardingCompleted: true,
    preferredAi: existing.preferredAi,
    iconMode: existing.iconMode,
  });
  const mapId = await ensureHometown(actor, homeCity);
  const bundle = await loadBundle(actor.repo, actor.userId, mapId);
  return { profile, bundle };
}

export async function planTrip(actor: Actor, input: PlanTripInput): Promise<{ profile: UserProfile; bundle: AtlasBundle }> {
  const profile = await loadProfile(actor);
  const built = await buildRoute(profile, input);
  const map = await createMap(actor.repo, actor.userId, {
    title: built.title,
    kind: "trip",
    destination: built.destination,
    startDate: built.startDate,
    endDate: built.endDate,
    centerLat: built.centerLat,
    centerLng: built.centerLng,
    coverEmoji: built.coverEmoji,
    tripBrief: built.brief,
  });
  await pinStays(actor, map, built.stays);
  const bundle = await loadBundle(actor.repo, actor.userId, map.id);
  return { profile, bundle };
}

export async function saveTripRoute(
  actor: Actor,
  mapId: string,
  input: PlanTripInput,
): Promise<{ profile: UserProfile; bundle: AtlasBundle }> {
  const profile = await loadProfile(actor);
  const built = await buildRoute(profile, input);
  await saveMapRoute(actor.repo, actor.userId, mapId, {
    title: built.title,
    destination: built.destination,
    startDate: built.startDate,
    endDate: built.endDate,
    centerLat: built.centerLat,
    centerLng: built.centerLng,
    coverEmoji: built.coverEmoji,
    tripBrief: built.brief,
  });
  const map = await actor.repo.getMapById(mapId);
  if (map) await pinStays(actor, map, built.stays);
  const bundle = await loadBundle(actor.repo, actor.userId, mapId);
  return { profile, bundle };
}

async function buildRoute(profile: UserProfile, input: PlanTripInput) {
  const named = (input.stops ?? [])
    .map((stop) => ({
      id: stop.id?.trim() || randomUUID(),
      name: stop.name.trim(),
      startDate: stop.startDate?.trim() || undefined,
      endDate: stop.endDate?.trim() || undefined,
      stayName: stop.stayName?.trim() || undefined,
    }))
    .filter((stop) => stop.name);
  if (named.length === 0 && input.destination?.trim()) {
    named.push({
      id: randomUUID(),
      name: input.destination.trim(),
      startDate: input.startDate?.trim() || undefined,
      endDate: input.endDate?.trim() || undefined,
      stayName: input.stay?.trim() || undefined,
    });
  }
  if (named.length === 0 && input.stay?.trim()) {
    named.push({
      id: randomUUID(),
      name: input.stay.trim(),
      startDate: input.startDate?.trim() || undefined,
      endDate: input.endDate?.trim() || undefined,
      stayName: input.stay.trim(),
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

  const arrival = arrivalPlace ? pointOf(arrivalPlace, input.arrival?.date, pointFor(arrivalPlace) ?? pointFor(first.name)) : null;
  const departure = pointOf(departurePlace, input.departure?.date || last.endDate || last.startDate, pointFor(departurePlace) ?? pointFor(last.name));
  const stays = stops.flatMap((stop) => {
    if (!stop.stayName) return [];
    const point = pointFor(`${stop.stayName}, ${stop.name}`) ?? (stop.lat != null && stop.lng != null ? { lat: stop.lat, lng: stop.lng } : null);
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
  const tripType = (TRIP_TYPES as readonly string[]).includes(input.tripType ?? "") ? (input.tripType as TripType) : undefined;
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
    startDate: input.startDate || arrival?.date || stops[0]?.startDate,
    endDate: input.endDate || departure?.date || stops[stops.length - 1]?.endDate,
    centerLat: center?.lat,
    centerLng: center?.lng,
    coverEmoji: tripTypeEmoji(tripType),
    brief,
    stays,
  };
}

function pointOf(place: string, date: string | undefined, point: { lat: number; lng: number } | null): TripPoint | null {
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

async function pinStays(actor: Actor, map: MapRecord, stays: { name: string; lat: number; lng: number }[]): Promise<void> {
  if (stays.length === 0) return;
  const lists = await actor.repo.listsForMap(map.id);
  let list = lists.find((item) => item.name === "Stay");
  if (!list) {
    list = await createList(actor.repo, actor.userId, {
      mapId: map.id,
      name: "Stay",
      emoji: "hotel",
      color: "#8f6b4a",
      description: "Where you are staying.",
    });
  }
  const places = await actor.repo.placesForMap(map.id);
  const saved = new Set(places.map((place) => place.name.toLowerCase()));
  for (const stay of stays) {
    if (saved.has(stay.name.toLowerCase())) continue;
    await addPlace(actor.repo, actor.userId, {
      listId: list.id,
      name: stay.name,
      lat: stay.lat,
      lng: stay.lng,
      icon: "hotel",
      personalNotes: "Where you are staying.",
      tags: ["stay"],
    });
    saved.add(stay.name.toLowerCase());
  }
}

export async function discoverMaps(actor: Actor, city: string | null): Promise<DiscoverMap[]> {
  const query = city?.trim() ?? "";
  if (actor.mode === "demo") {
    return withDemoDb((db) => {
      return db.maps
        .filter((map) => map.ownerId === actor.userId && map.isPublic)
        .filter((map) => {
          if (!query) return true;
          const haystack = `${map.destination ?? ""} ${map.title}`.toLowerCase();
          return haystack.includes(query.toLowerCase());
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((map) => ({
          id: map.id,
          title: map.title,
          slug: map.slug,
          destination: map.destination,
          coverEmoji: map.coverEmoji,
          creatorName: actor.displayName ?? "Demo traveler",
          placeCount: db.places.filter((place) => place.mapId === map.id && (map.shareScope === "all" || place.visited)).length,
          createdAt: map.createdAt,
          isVersion: false,
          isMine: true,
        }));
    });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("discover_shared", { city: query });
  if (error) {
    if (missingColumn(error)) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261229120000_map_shares.sql before opening Discover.");
    }
    throw new DomainError("DATABASE", error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    destination: typeof row.destination === "string" ? row.destination : null,
    coverEmoji: String(row.cover_emoji ?? "map"),
    creatorName: typeof row.creator_name === "string" ? row.creator_name : "Traveler",
    placeCount: typeof row.place_count === "number" ? row.place_count : Number(row.place_count ?? 0),
    createdAt: String(row.created_at),
    isVersion: row.is_version === true,
    isMine: row.is_mine === true,
  }));
}

export async function mergeUserTaste(userId: string, patch: Partial<TasteProfile>, homeCity?: string | null): Promise<UserProfile> {
  const current = await loadProfileForUser(userId);
  const next = normalizeProfile({
    homeCity: homeCity === undefined ? current.homeCity : homeCity,
    onboardingCompleted: current.onboardingCompleted,
    preferredAi: current.preferredAi,
    iconMode: current.iconMode,
    tasteProfile: { ...current.tasteProfile, ...patch },
  });
  return saveProfileForUser(userId, next);
}

export function preferredMapId(maps: (Pick<ClientMap, "id" | "kind"> & { isEverywhere?: boolean })[]): string | null {
  return (maps.find(isCity) ?? maps.find((map) => !map.isEverywhere) ?? maps[0])?.id ?? null;
}
