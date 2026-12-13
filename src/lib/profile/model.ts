import type { PreferredAi, TasteProfile, TripBrief, UserProfile } from "../domain/types";

export const DIETARY = [
  "None",
  "Vegetarian",
  "Vegan",
  "Pescatarian",
  "Gluten-free",
  "Dairy-free",
  "Halal",
  "Nut allergy",
] as const;

export const FOOD_VIBES = [
  "Neighborhood gems",
  "Fine dining",
  "Street food",
  "Brunch & bakeries",
  "Late-night eats",
] as const;

export const DRINK_VIBES = [
  "Craft cocktails",
  "Mezcal & agave",
  "Wine bars",
  "Specialty coffee",
  "Pubs & craft beer",
] as const;

export const FOOD_AND_DRINK_VIBES = [...FOOD_VIBES, ...DRINK_VIBES] as const;

export const BUDGETS = ["$", "$$", "$$$", "Mix"] as const;
export const PACES = ["Relaxed", "Balanced", "Packed"] as const;
export const COMPANIONS = ["Solo", "Partner", "Friends", "Family", "Dog-friendly"] as const;
export const TRIP_VIBES = [
  "Beach & relax",
  "Food & drink",
  "Nightlife",
  "Culture & sights",
  "Nature & day trips",
  "Shopping",
  "Wellness",
] as const;
export const TRAVEL_PARTIES = ["Solo", "Couple", "Friends", "Family"] as const;

export function emptyTaste(): TasteProfile {
  return {
    dietary: [],
    foodVibe: [],
    drinkVibe: [],
    budget: "",
    pace: "",
    companions: [],
    dealbreakers: "",
    notes: "",
  };
}

export function emptyProfile(): UserProfile {
  return { homeCity: null, tasteProfile: emptyTaste(), onboardingCompleted: false, preferredAi: null };
}

export function normalizePreferredAi(value: unknown): PreferredAi | null {
  return value === "claude" || value === "chatgpt" || value === "grok" ? value : null;
}

export function emptyTripBrief(): TripBrief {
  return {};
}

function pickStrings(value: unknown, allowed: readonly string[], max: number): string[] {
  if (!Array.isArray(value)) return [];
  const chosen: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const text = item.trim();
    if (!allowed.includes(text) || chosen.includes(text)) continue;
    chosen.push(text);
    if (chosen.length >= max) break;
  }
  return chosen;
}

function pickOne(value: unknown, allowed: readonly string[]): string {
  return typeof value === "string" && allowed.includes(value) ? value : "";
}

function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

export function normalizeTaste(value: unknown): TasteProfile {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const dietary = pickStrings(raw.dietary, DIETARY, DIETARY.length);
  return {
    dietary: dietary.includes("None") ? ["None"] : dietary,
    foodVibe: pickStrings(raw.foodVibe, FOOD_VIBES, FOOD_VIBES.length),
    drinkVibe: pickStrings(raw.drinkVibe, DRINK_VIBES, DRINK_VIBES.length),
    budget: pickOne(raw.budget, BUDGETS),
    pace: pickOne(raw.pace, PACES),
    companions: pickStrings(raw.companions, COMPANIONS, COMPANIONS.length),
    dealbreakers: clip(raw.dealbreakers, 500),
    notes: clip(raw.notes, 500),
  };
}

export function normalizeProfile(value: unknown): UserProfile {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const homeCity = clip(raw.homeCity, 80);
  return {
    homeCity: homeCity || null,
    tasteProfile: normalizeTaste(raw.tasteProfile),
    onboardingCompleted: raw.onboardingCompleted === true,
    preferredAi: normalizePreferredAi(raw.preferredAi),
  };
}

export function normalizeTripBrief(value: unknown): TripBrief {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const brief: TripBrief = {};
  const stayName = clip(raw.stayName, 120);
  const stayArea = clip(raw.stayArea, 120);
  const travelParty = pickOne(raw.travelParty, TRAVEL_PARTIES);
  const budget = pickOne(raw.budget, BUDGETS);
  const pace = pickOne(raw.pace, PACES);
  const mustDos = clip(raw.mustDos, 800);
  const extraNotes = clip(raw.extraNotes, 500);
  const tripVibe = pickStrings(raw.tripVibe, TRIP_VIBES, TRIP_VIBES.length);
  const dietaryOverride = pickStrings(raw.dietaryOverride, DIETARY, DIETARY.length);
  if (stayName) brief.stayName = stayName;
  if (stayArea) brief.stayArea = stayArea;
  if (typeof raw.stayLat === "number" && Number.isFinite(raw.stayLat)) brief.stayLat = raw.stayLat;
  if (typeof raw.stayLng === "number" && Number.isFinite(raw.stayLng)) brief.stayLng = raw.stayLng;
  if (travelParty) brief.travelParty = travelParty;
  if (tripVibe.length > 0) brief.tripVibe = tripVibe;
  if (budget) brief.budget = budget;
  if (pace) brief.pace = pace;
  if (mustDos) brief.mustDos = mustDos;
  if (dietaryOverride.length > 0) brief.dietaryOverride = dietaryOverride.includes("None") ? ["None"] : dietaryOverride;
  if (extraNotes) brief.extraNotes = extraNotes;
  return brief;
}

export function splitVibes(selected: readonly string[]): { foodVibe: string[]; drinkVibe: string[] } {
  return {
    foodVibe: selected.filter((item) => (FOOD_VIBES as readonly string[]).includes(item)),
    drinkVibe: selected.filter((item) => (DRINK_VIBES as readonly string[]).includes(item)),
  };
}

export function joinList(values: string[] | undefined, empty = "Not set"): string {
  const items = (values ?? []).filter(Boolean);
  return items.length > 0 ? items.join(", ") : empty;
}
