import { isOfferedAi } from "@/lib/ai/launch";
import { parseIconMode } from "@/lib/icons/mode";
import type { PreferredAi, TasteProfile, TripBrief, TripPoint, TripStop, TripType, UserProfile } from "../domain/types";

export const DIETARY = [
  "None",
  "Vegetarian",
  "Vegan",
  "Pescatarian",
  "Gluten-free",
  "Dairy-free",
  "Halal",
  "Kosher",
  "Nut allergy",
  "Shellfish allergy",
  "Egg-free",
  "No pork",
  "No alcohol",
] as const;

export const FOOD_VIBES = [
  "Neighborhood gems",
  "Fine dining",
  "Street food",
  "Brunch & bakeries",
  "Late-night eats",
  "Local classics",
  "Food markets",
  "Seafood",
  "Pizza & pasta",
  "Steak & BBQ",
  "Burgers",
  "Tacos",
  "Noodles & ramen",
  "Curry & spice",
  "Desserts & ice cream",
] as const;

export const DRINK_VIBES = [
  "Craft cocktails",
  "Mezcal & agave",
  "Wine bars",
  "Specialty coffee",
  "Pubs & craft beer",
  "Whisky bars",
  "Rooftop bars",
] as const;

export const FOOD_AND_DRINK_VIBES = [...FOOD_VIBES, ...DRINK_VIBES] as const;

export const BUDGETS = ["$", "$$", "$$$", "Mix"] as const;
export const PACES = ["Relaxed", "Balanced", "Packed"] as const;
export const COMPANIONS = ["Solo", "Partner", "Friends", "Family", "Dog-friendly"] as const;
export const CHILDREN = ["No children", "Baby (0-2)", "Ages 3-6", "Ages 7-12", "Teenagers"] as const;
export const GETTING_AROUND = ["Walking", "Public transport", "Taxi", "Car", "Bike"] as const;
export const ACCESS_NEEDS = ["Step-free access", "Short walks", "Pushchair-friendly", "Quiet places"] as const;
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
export const TRIP_TYPES = ["city", "beach", "multi-stop", "food-wine", "family", "adventure", "weekend"] as const;

export const INTERESTS = ["Beaches", "Culture", "Nightlife", "Nature", "Shopping", "Wellness", "Adventure", "History", "Live music", "Theatre & shows", "Sport", "Viewpoints", "Theme parks"] as const;

export const PRIVATE_FIELDS = ["notes", "dealbreakers", "mustHaves", "companions"] as const;

export function emptyTaste(): TasteProfile {
  return {
    dietary: [],
    foodVibe: [],
    drinkVibe: [],
    budget: "",
    pace: "",
    companions: [],
    children: [],
    gettingAround: [],
    accessNeeds: [],
    interests: [],
    mustHaves: "",
    dealbreakers: "",
    notes: "",
    privateFields: [],
  };
}

export function emptyProfile(): UserProfile {
  return { homeCity: null, tasteProfile: emptyTaste(), onboardingCompleted: false, preferredAi: null, iconMode: "mono" };
}

export function normalizePreferredAi(value: unknown): PreferredAi | null {
  return isOfferedAi(value) ? value : null;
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
  const children = pickStrings(raw.children, CHILDREN, CHILDREN.length);
  const declinedSuggestions = Array.isArray(raw.declinedSuggestions)
    ? [...new Set(raw.declinedSuggestions.map((item) => clip(item, 60)).filter(Boolean))].slice(0, 40)
    : [];
  return {
    dietary: dietary.includes("None") ? ["None"] : dietary,
    foodVibe: pickStrings(raw.foodVibe, FOOD_VIBES, FOOD_VIBES.length),
    drinkVibe: pickStrings(raw.drinkVibe, DRINK_VIBES, DRINK_VIBES.length),
    budget: pickOne(raw.budget, BUDGETS),
    pace: pickOne(raw.pace, PACES),
    companions: pickStrings(raw.companions, COMPANIONS, COMPANIONS.length),
    children: children.includes("No children") ? ["No children"] : children,
    gettingAround: pickStrings(raw.gettingAround, GETTING_AROUND, GETTING_AROUND.length),
    accessNeeds: pickStrings(raw.accessNeeds, ACCESS_NEEDS, ACCESS_NEEDS.length),
    interests: pickStrings(raw.interests, INTERESTS, INTERESTS.length),
    mustHaves: clip(raw.mustHaves, 500),
    dealbreakers: clip(raw.dealbreakers, 500),
    notes: clip(raw.notes, 500),
    privateFields: pickStrings(raw.privateFields, PRIVATE_FIELDS, PRIVATE_FIELDS.length),
    ...(declinedSuggestions.length > 0 ? { declinedSuggestions } : {}),
  };
}

/** Hard dietary needs for a map: every member's list, plus a trip override. "None" never cancels someone else's diet. */
export function unionDietary(lists: readonly (readonly string[])[], override?: readonly string[]): string[] {
  const chosen: string[] = [];
  const add = (item: string) => {
    if (!item || item === "None" || chosen.includes(item)) return;
    chosen.push(item);
  };
  for (const list of lists) {
    for (const item of list) add(item);
  }
  for (const item of override ?? []) add(item);
  return chosen;
}

export function normalizeProfile(value: unknown): UserProfile {
  const raw = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const homeCity = clip(raw.homeCity, 80);
  return {
    homeCity: homeCity || null,
    tasteProfile: normalizeTaste(raw.tasteProfile),
    onboardingCompleted: raw.onboardingCompleted === true,
    preferredAi: normalizePreferredAi(raw.preferredAi),
    iconMode: parseIconMode(raw.iconMode),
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
  const tripType = pickOne(raw.tripType, TRIP_TYPES) as TripType | "";
  if (tripType) brief.tripType = tripType;
  const arrival = readPoint(raw.arrival);
  const departure = readPoint(raw.departure);
  if (arrival) brief.arrival = arrival;
  if (departure) brief.departure = departure;
  const stops = readStops(raw.stops);
  if (stops.length > 0) brief.stops = stops;
  return brief;
}

function readPoint(value: unknown): TripPoint | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const place = clip(raw.place, 120);
  if (!place) return null;
  const point: TripPoint = { place };
  const date = clip(raw.date, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) point.date = date;
  if (typeof raw.lat === "number" && Number.isFinite(raw.lat)) point.lat = raw.lat;
  if (typeof raw.lng === "number" && Number.isFinite(raw.lng)) point.lng = raw.lng;
  return point;
}

function readStops(value: unknown): TripStop[] {
  if (!Array.isArray(value)) return [];
  const stops: TripStop[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Record<string, unknown>;
    const name = clip(raw.name, 120);
    if (!name) continue;
    const stop: TripStop = {
      id: clip(raw.id, 80) || `stop-${stops.length + 1}`,
      name,
    };
    const startDate = clip(raw.startDate, 10);
    const endDate = clip(raw.endDate, 10);
    const stayName = clip(raw.stayName, 120);
    if (/^\d{4}-\d{2}-\d{2}$/.test(startDate)) stop.startDate = startDate;
    if (/^\d{4}-\d{2}-\d{2}$/.test(endDate)) stop.endDate = endDate;
    if (stayName) stop.stayName = stayName;
    if (typeof raw.lat === "number" && Number.isFinite(raw.lat)) stop.lat = raw.lat;
    if (typeof raw.lng === "number" && Number.isFinite(raw.lng)) stop.lng = raw.lng;
    stops.push(stop);
    if (stops.length >= 8) break;
  }
  return stops;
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
