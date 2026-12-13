import "server-only";

import type { Actor } from "@/lib/auth/context";
import { readDemoProfile, withDemoDb, writeDemoProfile } from "@/lib/demo/file-repo";
import { DomainError } from "@/lib/domain/errors";
import { addPlace, createList, createMap, loadBundle } from "@/lib/domain/service";
import type { AtlasBundle, DiscoverMap, MapRecord, TasteProfile, UserProfile } from "@/lib/domain/types";
import { geocodeQuery } from "@/lib/google/places";
import { isSupabaseConfigured } from "@/lib/env";
import { emptyProfile, normalizeProfile, normalizeTaste, normalizeTripBrief } from "@/lib/profile/model";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export interface SaveTasteInput {
  homeCity: string;
  taste: TasteProfile;
}

export interface PlanTripInput {
  destination: string;
  startDate?: string;
  endDate?: string;
  stay?: string;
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
    message.includes("discover_maps") ||
    message.includes("preferred_ai")
  );
}

function profileFromRow(data: { home_city?: unknown; taste_profile?: unknown; onboarding_completed?: unknown; preferred_ai?: unknown }) {
  return normalizeProfile({
    homeCity: data.home_city,
    tasteProfile: data.taste_profile,
    onboardingCompleted: data.onboarding_completed,
    preferredAi: data.preferred_ai,
  });
}

export async function loadProfile(actor: Actor): Promise<UserProfile> {
  if (actor.mode === "demo") return readDemoProfile();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("home_city, taste_profile, onboarding_completed, preferred_ai")
    .eq("id", actor.userId)
    .maybeSingle();
  if (error) {
    if (missingColumn(error) && (error.message ?? "").toLowerCase().includes("preferred_ai")) {
      const fallback = await supabase
        .from("profiles")
        .select("home_city, taste_profile, onboarding_completed")
        .eq("id", actor.userId)
        .maybeSingle();
      if (fallback.error) {
        if (missingColumn(fallback.error)) return emptyProfile();
        throw new DomainError("DATABASE", fallback.error.message);
      }
      if (!fallback.data) return emptyProfile();
      return profileFromRow(fallback.data);
    }
    if (missingColumn(error)) return emptyProfile();
    throw new DomainError("DATABASE", error.message);
  }
  if (!data) return emptyProfile();
  return profileFromRow(data);
}

export async function loadProfileForUser(userId: string): Promise<UserProfile> {
  if (!isSupabaseConfigured()) return readDemoProfile();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("home_city, taste_profile, onboarding_completed, preferred_ai")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    if ((error.message ?? "").toLowerCase().includes("preferred_ai")) {
      const fallback = await admin
        .from("profiles")
        .select("home_city, taste_profile, onboarding_completed")
        .eq("id", userId)
        .maybeSingle();
      if (fallback.error) throw new DomainError("DATABASE", fallback.error.message);
      if (!fallback.data) return emptyProfile();
      return profileFromRow(fallback.data);
    }
    throw new DomainError("DATABASE", error.message);
  }
  if (!data) return emptyProfile();
  return profileFromRow(data);
}

async function persistProfile(actor: Actor, profile: UserProfile, options?: { requirePreferred?: boolean }): Promise<UserProfile> {
  const saved = normalizeProfile(profile);
  if (actor.mode === "demo") return writeDemoProfile(saved);
  const supabase = await createClient();
  const base = {
    home_city: saved.homeCity,
    taste_profile: saved.tasteProfile,
    onboarding_completed: saved.onboardingCompleted,
  };
  const { error } = await supabase.from("profiles").update({ ...base, preferred_ai: saved.preferredAi }).eq("id", actor.userId);
  if (error && (error.message ?? "").toLowerCase().includes("preferred_ai")) {
    if (options?.requirePreferred) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261213140000_ai_assistant_history.sql before saving a preferred AI.");
    }
    const fallback = await supabase.from("profiles").update(base).eq("id", actor.userId);
    if (fallback.error) {
      if (missingColumn(fallback.error)) {
        throw new DomainError("DATABASE", "Apply supabase/migrations/20261213110000_taste_profile_and_trip_brief.sql before saving a taste profile.");
      }
      throw new DomainError("DATABASE", fallback.error.message);
    }
    return saved;
  }
  if (error) {
    if (missingColumn(error)) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261213110000_taste_profile_and_trip_brief.sql before saving a taste profile.");
    }
    throw new DomainError("DATABASE", error.message);
  }
  return saved;
}

export async function saveProfileForUser(userId: string, profile: UserProfile): Promise<UserProfile> {
  const saved = normalizeProfile(profile);
  if (!isSupabaseConfigured()) return writeDemoProfile(saved);
  const admin = createAdminClient();
  const base = {
    home_city: saved.homeCity,
    taste_profile: saved.tasteProfile,
    onboarding_completed: saved.onboardingCompleted,
  };
  const { error } = await admin.from("profiles").update({ ...base, preferred_ai: saved.preferredAi }).eq("id", userId);
  if (error && (error.message ?? "").toLowerCase().includes("preferred_ai")) {
    const fallback = await admin.from("profiles").update(base).eq("id", userId);
    if (fallback.error) throw new DomainError("DATABASE", fallback.error.message);
    return saved;
  }
  if (error) throw new DomainError("DATABASE", error.message);
  return saved;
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
    (map) => map.kind === "hometown" && (sameCity(map.destination, city) || sameCity(map.title, city)),
  );
  if (existing) return existing.id;
  const created = await createMap(actor.repo, actor.userId, {
    title: city,
    kind: "hometown",
    destination: city,
    coverEmoji: "🏘️",
  });
  return created.id;
}

export async function saveTaste(actor: Actor, input: SaveTasteInput): Promise<{ profile: UserProfile; bundle: AtlasBundle }> {
  const homeCity = input.homeCity.trim();
  if (!homeCity) throw new DomainError("INVALID", "Add your home city to finish.");
  const existing = await loadProfile(actor);
  const profile = await persistProfile(actor, {
    homeCity,
    tasteProfile: normalizeTaste(input.taste),
    onboardingCompleted: true,
    preferredAi: existing.preferredAi,
  });
  const mapId = await ensureHometown(actor, homeCity);
  const bundle = await loadBundle(actor.repo, actor.userId, mapId);
  return { profile, bundle };
}

export async function planTrip(actor: Actor, input: PlanTripInput): Promise<{ profile: UserProfile; bundle: AtlasBundle }> {
  const destination = input.destination.trim();
  if (!destination) throw new DomainError("INVALID", "Add a destination.");
  const profile = await loadProfile(actor);
  const stay = input.stay?.trim() ?? "";
  const point = stay ? await geocodeQuery(stay) : null;
  const brief = normalizeTripBrief({
    stayName: stay || undefined,
    stayArea: destination,
    stayLat: point?.lat,
    stayLng: point?.lng,
    travelParty: input.travelParty,
    tripVibe: input.tripVibe,
    budget: input.budget || profile.tasteProfile.budget,
    pace: input.pace || profile.tasteProfile.pace,
    mustDos: input.mustDos,
    dietaryOverride: input.dietaryOverride,
    extraNotes: input.extraNotes,
  });
  const map = await createMap(actor.repo, actor.userId, {
    title: destination,
    kind: "trip",
    destination,
    startDate: input.startDate,
    endDate: input.endDate,
    centerLat: point?.lat,
    centerLng: point?.lng,
    coverEmoji: "🧳",
    tripBrief: brief,
  });
  if (point && stay) await pinStay(actor, map, stay, point.lat, point.lng);
  const bundle = await loadBundle(actor.repo, actor.userId, map.id);
  return { profile, bundle };
}

async function pinStay(actor: Actor, map: MapRecord, name: string, lat: number, lng: number): Promise<void> {
  const list = await createList(actor.repo, actor.userId, {
    mapId: map.id,
    name: "Stay",
    emoji: "🏨",
    color: "#8f6b4a",
    description: "Where you are staying.",
  });
  await addPlace(actor.repo, actor.userId, {
    listId: list.id,
    name,
    lat,
    lng,
    personalNotes: "Where you are staying.",
    tags: ["stay"],
  });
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
        }));
    });
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("discover_maps", { city: query });
  if (error) {
    if (missingColumn(error)) {
      throw new DomainError("DATABASE", "Apply supabase/migrations/20261213110000_taste_profile_and_trip_brief.sql before opening Discover.");
    }
    throw new DomainError("DATABASE", error.message);
  }
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    destination: typeof row.destination === "string" ? row.destination : null,
    coverEmoji: String(row.cover_emoji ?? "🗺️"),
    creatorName: typeof row.creator_name === "string" ? row.creator_name : "Traveler",
    placeCount: typeof row.place_count === "number" ? row.place_count : Number(row.place_count ?? 0),
    createdAt: String(row.created_at),
  }));
}

export async function mergeUserTaste(userId: string, patch: Partial<TasteProfile>, homeCity?: string | null): Promise<UserProfile> {
  const current = await loadProfileForUser(userId);
  const next = normalizeProfile({
    homeCity: homeCity === undefined ? current.homeCity : homeCity,
    onboardingCompleted: current.onboardingCompleted,
    preferredAi: current.preferredAi,
    tasteProfile: { ...current.tasteProfile, ...patch },
  });
  return saveProfileForUser(userId, next);
}

export function preferredMapId(maps: { id: string; kind: string }[]): string | null {
  return maps.find((map) => map.kind === "hometown")?.id ?? maps[0]?.id ?? null;
}
