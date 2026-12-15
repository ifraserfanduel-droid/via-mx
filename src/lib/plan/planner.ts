import { distanceMeters } from "@/lib/domain/text";
import type {
  HoursStatus,
  PlanPace,
  PlanProposalResult,
  PlanSettings,
  ProposalStop,
  ProposalSuggestion,
  StopSlot,
  SwapAlternative,
} from "@/lib/domain/types";

import { clockFromMinutes, hoursAt, minutesFromClock, parseWeekdayHours, type HoursTable } from "@/lib/plan/hours";
import { estimateLeg } from "@/lib/plan/estimate";
import { rankSourcesEnabled, rankVerdictsEnabled } from "@/lib/plan/settings";

export interface PlannerPlace {
  id: string;
  name: string;
  lat: number;
  lng: number;
  tags: string[];
  icon: string | null;
  listName: string | null;
  rating: number | null;
  userRatingsTotal: number | null;
  priceLevel: number | null;
  weekdayHours: string[];
  isFavorite: boolean;
  visited: boolean;
  independentSources: number;
  sourceBadge: string | null;
  /** Precomputed verdict term V (0 when none). */
  verdictScore?: number;
  /** Precomputed engagement term E (0 when none). */
  engagementScore?: number;
  verdictWarnings?: string[];
}

export interface PlannerLock {
  placeId: string;
  slot: StopSlot | null;
  sortOrder: number;
  durationMin: number | null;
  timeLabel: string | null;
}

export interface PlannerDay {
  id: string;
  dayNumber: number;
  date: string | null;
  dayStart: string;
  dayEnd: string;
  base: { lat: number; lng: number; name: string | null } | null;
  locked: PlannerLock[];
  currentPlaceIds: string[];
}

export interface PlannerSuggestion extends ProposalSuggestion {
  independentSources: number;
  sourceBadge: string | null;
}

const PACE_SLOTS: Record<PlanPace, StopSlot[]> = {
  Relaxed: ["coffee", "morning", "lunch", "dinner"],
  Balanced: ["coffee", "morning", "lunch", "afternoon", "dinner"],
  Packed: ["breakfast", "coffee", "morning", "lunch", "afternoon", "dinner", "evening"],
};

const SLOT_MINUTE: Record<StopSlot, number> = {
  breakfast: 8 * 60 + 30,
  coffee: 9 * 60 + 30,
  morning: 11 * 60,
  lunch: 13 * 60 + 30,
  afternoon: 15 * 60 + 30,
  dinner: 19 * 60,
  evening: 21 * 60,
};

const SLOT_WORDS: Record<StopSlot, string[]> = {
  breakfast: ["breakfast", "brunch", "bakery", "cafe", "coffee"],
  coffee: ["coffee", "cafe", "bakery", "specialty-coffee"],
  morning: ["museum", "sight", "ruins", "viewpoint", "park", "cenote", "gallery", "historic"],
  lunch: ["lunch", "tacos", "restaurant", "food", "vegan", "cafe", "casual"],
  afternoon: ["beach", "swim", "activity", "park", "cenote", "club"],
  dinner: ["dinner", "tasting", "restaurant", "fine-dining", "tacos"],
  evening: ["mezcal", "cocktail", "bar", "drinks", "nightlife", "wine"],
};

const MEALS = new Set<StopSlot>(["breakfast", "lunch", "dinner"]);

const ALL_SLOTS: StopSlot[] = ["breakfast", "coffee", "morning", "lunch", "afternoon", "dinner", "evening"];

export function bestSlot(
  place: { name: string; tags: string[]; icon?: string | null; listName?: string | null },
  timeLabel: string | null,
): StopSlot {
  const ranked = ALL_SLOTS.map((slot) => ({ slot, fit: slotFit(place, slot) })).filter((item) => item.fit > 0);
  const byTime = slotFromClock(timeLabel);
  if (byTime && ranked.some((item) => item.slot === byTime)) return byTime;
  ranked.sort((a, b) => b.fit - a.fit);
  return ranked[0]?.slot ?? byTime ?? "morning";
}

function slotFromClock(label: string | null): StopSlot | null {
  if (!label) return null;
  const match = label.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  if (minute < 9 * 60) return "breakfast";
  if (minute < 11 * 60) return "coffee";
  if (minute < 12 * 60 + 30) return "morning";
  if (minute < 15 * 60) return "lunch";
  if (minute < 17 * 60 + 30) return "afternoon";
  if (minute < 20 * 60 + 30) return "dinner";
  return "evening";
}

export function paceTarget(pace: PlanPace): number {
  return PACE_SLOTS[pace].length;
}

export function slotsForPace(pace: PlanPace, dayStart: string, dayEnd: string): StopSlot[] {
  const start = minutesFromClock(dayStart) ?? 8 * 60 + 30;
  const end = minutesFromClock(dayEnd) ?? 22 * 60;
  const hours = Math.max(0, end - start) / 60;
  const full = PACE_SLOTS[pace];
  if (hours >= 8) return full;
  const shorter = Math.max(2, full.length - (hours < 6 ? 2 : 1));
  return full.slice(0, shorter);
}

function haystack(place: { name: string; tags: string[]; icon?: string | null; listName?: string | null }): string {
  return [place.name, place.icon ?? "", place.listName ?? "", ...place.tags].join(" ").toLowerCase();
}

export function slotFit(place: { name: string; tags: string[]; icon?: string | null; listName?: string | null }, slot: StopSlot): number {
  const text = haystack(place);
  const hits = SLOT_WORDS[slot].filter((word) => text.includes(word)).length;
  return hits;
}

export function meetsDiet(place: { name: string; tags: string[]; icon?: string | null; listName?: string | null }, needs: string[]): boolean {
  if (needs.length === 0) return true;
  const text = haystack(place);
  return needs.every((need) => {
    const token = need.toLowerCase().replace(/\s+/g, "-");
    if (token === "none") return true;
    if (token === "vegan") return text.includes("vegan");
    if (token === "vegetarian") return text.includes("vegetarian") || text.includes("vegan");
    if (token === "gluten-free") return text.includes("gluten-free") || text.includes("gluten free");
    return text.includes(token) || text.includes(token.replace(/-/g, " "));
  });
}

function hoursTable(place: { weekdayHours: string[] }): HoursTable {
  return parseWeekdayHours(place.weekdayHours);
}

export function hoursFor(place: { weekdayHours: string[] }, date: string | null, slot: StopSlot): HoursStatus {
  return hoursAt(hoursTable(place), date, SLOT_MINUTE[slot]);
}

function budgetMax(budget: PlanSettings["budget"]): number | null {
  if (budget === "$") return 1;
  if (budget === "$$") return 2;
  if (budget === "$$$") return 3;
  return null;
}

function dietNeeds(settings: PlanSettings, extra: string[]): string[] {
  const seen = new Set<string>();
  const needs: string[] = [];
  for (const item of [...(settings.dietary ?? []), ...extra]) {
    const key = item.trim();
    if (!key || key === "None" || seen.has(key.toLowerCase())) continue;
    seen.add(key.toLowerCase());
    needs.push(key);
  }
  return needs;
}

function inferSlot(lock: PlannerLock): StopSlot | null {
  if (lock.slot) return lock.slot;
  const minute = minutesFromClock(lock.timeLabel);
  if (minute == null) return null;
  if (minute < 9 * 60) return "breakfast";
  if (minute < 11 * 60) return "coffee";
  if (minute < 12 * 60 + 30) return "morning";
  if (minute < 15 * 60) return "lunch";
  if (minute < 17 * 60 + 30) return "afternoon";
  if (minute < 20 * 60 + 30) return "dinner";
  return "evening";
}

function durationFor(slot: StopSlot, pace: PlanPace, locked: number | null): number {
  if (locked != null) return locked;
  const base = slot === "coffee" || slot === "breakfast" ? 40 : slot === "lunch" || slot === "dinner" ? 75 : slot === "evening" ? 60 : 90;
  if (pace === "Relaxed") return base + 15;
  if (pace === "Packed") return Math.max(30, base - 15);
  return base;
}

function nearestDay<T extends { base: PlannerDay["base"] }>(place: { lat: number; lng: number }, days: T[]): T {
  const withBase = days.filter((day) => day.base);
  if (withBase.length === 0) return days[0];
  return withBase.slice().sort((a, b) => distanceMeters(place, a.base!) - distanceMeters(place, b.base!))[0];
}

function inArea(place: { lat: number; lng: number }, day: PlannerDay, days: PlannerDay[]): boolean {
  if (!day.base) return true;
  const here = distanceMeters(place, day.base);
  const bases = days.filter((item) => item.base);
  const nearest = Math.min(...bases.map((item) => distanceMeters(place, item.base!)));
  return here <= nearest + 400 || here <= 2000;
}

function scorePlace(
  place: PlannerPlace,
  slot: StopSlot,
  day: PlannerDay,
  days: PlannerDay[],
  settings: PlanSettings,
  rank: boolean,
): number {
  const fit = slotFit(place, slot);
  if (fit <= 0) return Number.NEGATIVE_INFINITY;
  let score = fit * 12;
  if (place.isFavorite) score += 8;
  if (!place.visited) score += 2;
  if (place.rating != null) score += place.rating * Math.log10((place.userRatingsTotal ?? 0) + 10);
  const max = budgetMax(settings.budget);
  if (max != null && place.priceLevel != null) score += place.priceLevel <= max ? 3 : -6;
  if (rank) {
    score += place.independentSources * 5;
    if (rankVerdictsEnabled(settings)) {
      score += place.verdictScore ?? 0;
      score += place.engagementScore ?? 0;
    }
  }
  for (const interest of settings.interests ?? []) {
    if (haystack(place).includes(interest.toLowerCase())) score += 4;
  }
  if (day.base) {
    const km = distanceMeters(place, day.base) / 1000;
    score -= km * 2;
    if (!inArea(place, day, days)) score -= 25;
  }
  return score;
}

function stopFromPlace(
  place: PlannerPlace | null,
  suggestion: PlannerSuggestion | null,
  slot: StopSlot,
  pace: PlanPace,
  locked: PlannerLock | null,
  reason: string,
): ProposalStop {
  const name = place?.name ?? suggestion?.name ?? "Stop";
  return {
    placeId: place?.id ?? null,
    suggestion: suggestion
      ? {
          googlePlaceId: suggestion.googlePlaceId,
          name: suggestion.name,
          lat: suggestion.lat,
          lng: suggestion.lng,
          address: suggestion.address,
          rating: suggestion.rating,
          userRatingsTotal: suggestion.userRatingsTotal,
          priceLevel: suggestion.priceLevel,
          weekdayHours: suggestion.weekdayHours,
          tags: suggestion.tags,
          primaryType: suggestion.primaryType,
        }
      : null,
    name,
    slot,
    durationMin: durationFor(slot, pace, locked?.durationMin ?? null),
    reason,
    locked: Boolean(locked),
    suggested: Boolean(suggestion),
    sourceBadge: place?.sourceBadge ?? suggestion?.sourceBadge ?? null,
    verdictScore: place?.verdictScore ?? null,
    verdictWarnings: place?.verdictWarnings ?? [],
    plannedStart: null,
    hoursStatus: "unknown",
  };
}

function reasonFor(place: PlannerPlace, slot: StopSlot, day: PlannerDay): string {
  const bits: string[] = [];
  if (place.sourceBadge) bits.push(place.sourceBadge);
  if (place.isFavorite) bits.push("a favourite");
  const near = day.base?.name ? `near ${day.base.name}` : "in this day's area";
  bits.push(`${slot} ${near}`);
  return bits.join(" · ");
}

export function buildProposal(input: {
  days: PlannerDay[];
  places: PlannerPlace[];
  suggestions?: PlannerSuggestion[];
  settings: PlanSettings;
  dietary?: string[];
  dayIds?: string[];
}): PlanProposalResult {
  const settings = input.settings ?? {};
  const pace: PlanPace = settings.pace ?? "Balanced";
  const needs = dietNeeds(settings, input.dietary ?? []);
  const rank = rankSourcesEnabled(settings);
  const days = [...input.days].sort((a, b) => a.dayNumber - b.dayNumber);
  const scope = new Set(input.dayIds && input.dayIds.length > 0 ? input.dayIds : days.map((day) => day.id));
  const byId = new Map(input.places.map((place) => [place.id, place]));
  const used = new Set<string>();
  for (const day of days) {
    for (const lock of day.locked) used.add(lock.placeId);
    if (!scope.has(day.id)) {
      for (const id of day.currentPlaceIds) used.add(id);
    }
  }

  const unplaced: PlanProposalResult["unplaced"] = [];
  const mustSeeDay = new Map<string, string>();
  for (const id of settings.mustSeePlaceIds ?? []) {
    if ([...used].includes(id) && days.some((day) => day.locked.some((lock) => lock.placeId === id))) continue;
    const place = byId.get(id);
    if (!place) {
      unplaced.push({ placeId: id, name: "Must-see", reason: "That must-see is not saved on this map." });
      continue;
    }
    const openDays = days.filter((day) => scope.has(day.id) && hoursFor(place, day.date, "morning") !== "closed");
    if (openDays.length === 0) {
      unplaced.push({ placeId: id, name: place.name, reason: "Closed on every day of this trip." });
      continue;
    }
    mustSeeDay.set(id, nearestDay(place, openDays).id);
  }

  const suggestions = input.suggestions ?? [];
  const usedSuggestions = new Set<string>();
  const resultDays: PlanProposalResult["days"] = [];
  const notices: string[] = [];

  for (const day of days) {
    if (!scope.has(day.id)) continue;
    const template = slotsForPace(pace, day.dayStart, day.dayEnd);
    const locks = [...day.locked].sort((a, b) => a.sortOrder - b.sortOrder);
    const lockBySlot = new Map<StopSlot, PlannerLock>();
    const extraLocks: PlannerLock[] = [];
    const taken = new Set<StopSlot>();
    for (const lock of locks) {
      const preferred = inferSlot(lock);
      const slot =
        (preferred && template.includes(preferred) && !taken.has(preferred) ? preferred : null) ??
        template.find((item) => !taken.has(item)) ??
        null;
      if (!slot) {
        extraLocks.push(lock);
        continue;
      }
      taken.add(slot);
      lockBySlot.set(slot, lock);
    }

    const mustBySlot = new Map<StopSlot, PlannerPlace>();
    for (const [placeId, dayId] of mustSeeDay) {
      if (dayId !== day.id || used.has(placeId)) continue;
      const place = byId.get(placeId);
      if (!place) continue;
      const slot = template.find(
        (item) =>
          !lockBySlot.has(item) &&
          !mustBySlot.has(item) &&
          slotFit(place, item) > 0 &&
          (!MEALS.has(item) || meetsDiet(place, needs)) &&
          hoursFor(place, day.date, item) !== "closed",
      );
      if (!slot) {
        unplaced.push({ placeId, name: place.name, reason: "No open slot left around the locked stops." });
        continue;
      }
      mustBySlot.set(slot, place);
      used.add(placeId);
    }

    const chosen: ProposalStop[] = [];
    const missed: StopSlot[] = [];
    for (const slot of template) {
      const lock = lockBySlot.get(slot);
      if (lock) {
        const place = byId.get(lock.placeId) ?? null;
        chosen.push(
          stopFromPlace(place, null, slot, pace, lock, place ? `Locked · ${place.name}` : "Locked stop"),
        );
        continue;
      }
      const must = mustBySlot.get(slot);
      if (must) {
        chosen.push(stopFromPlace(must, null, slot, pace, null, `Must-see · ${reasonFor(must, slot, day)}`));
        continue;
      }
      const pool = input.places
        .filter((place) => !used.has(place.id))
        .filter((place) => !MEALS.has(slot) || meetsDiet(place, needs))
        .filter((place) => hoursFor(place, day.date, slot) !== "closed")
        .filter((place) => {
          const bases = days.filter((item) => item.base);
          if (bases.length === 0 || !day.base) return true;
          return nearestDay(place, bases).id === day.id || inArea(place, day, days);
        })
        .map((place) => ({ place, score: scorePlace(place, slot, day, days, settings, rank) }))
        .filter((item) => Number.isFinite(item.score));
      const ranked = pool.sort((a, b) => b.score - a.score || a.place.name.localeCompare(b.place.name));
      const best = ranked[0];
      if (!best) {
        missed.push(slot);
        continue;
      }
      used.add(best.place.id);
      chosen.push(stopFromPlace(best.place, null, slot, pace, null, reasonFor(best.place, slot, day)));
    }

    for (const slot of missed) {
      const suggestion = suggestions
        .filter((item) => !usedSuggestions.has(item.googlePlaceId))
        .filter((item) => slotFit(item, slot) > 0)
        .filter((item) => !MEALS.has(slot) || meetsDiet(item, needs))
        .filter((item) => hoursFor(item, day.date, slot) !== "closed")
        .sort((a, b) => slotFit(b, slot) - slotFit(a, slot) || a.name.localeCompare(b.name))[0];
      if (!suggestion) continue;
      usedSuggestions.add(suggestion.googlePlaceId);
      chosen.push(
        stopFromPlace(null, suggestion, slot, pace, null, `Suggested · ${slot}${day.base?.name ? ` near ${day.base.name}` : ""}`),
      );
    }

    for (const lock of extraLocks) {
      const place = byId.get(lock.placeId) ?? null;
      const slot = inferSlot(lock) ?? "afternoon";
      chosen.push(stopFromPlace(place, null, slot, pace, lock, place ? `Locked · ${place.name}` : "Locked stop"));
    }

    const located = chosen.map((stop) => {
      const place = stop.placeId ? byId.get(stop.placeId) : null;
      const point = place ?? stop.suggestion;
      return { stop, lat: point?.lat ?? day.base?.lat ?? 0, lng: point?.lng ?? day.base?.lng ?? 0 };
    });
    let cursor = minutesFromClock(day.dayStart) ?? 8 * 60 + 30;
    let previous: { lat: number; lng: number } | null = day.base;
    for (const item of located) {
      const travel = previous ? estimateLeg(previous, item, settings.transport ?? "walk_taxi").minutes : 0;
      const start = Math.max(cursor + travel, SLOT_MINUTE[item.stop.slot]);
      item.stop.plannedStart = clockFromMinutes(start);
      const table = item.stop.suggestion
        ? parseWeekdayHours(item.stop.suggestion.weekdayHours)
        : item.stop.placeId
          ? hoursTable(byId.get(item.stop.placeId) ?? { weekdayHours: [] })
          : { known: false, periods: [], unknownDays: [] };
      item.stop.hoursStatus = hoursAt(table, day.date, start);
      cursor = start + item.stop.durationMin;
      previous = { lat: item.lat, lng: item.lng };
    }

    const kept = new Set(chosen.flatMap((stop) => (stop.placeId ? [stop.placeId] : [])));
    const removedPlaceIds = day.currentPlaceIds.filter((id) => !kept.has(id) && !day.locked.some((lock) => lock.placeId === id));
    const missing = Math.max(0, template.length - chosen.length);
    const dietNote = needs.length > 0 && missed.some((slot) => MEALS.has(slot)) ? ` No saved ${needs.join(" and ")} meal for ${missed.filter((slot) => MEALS.has(slot)).join(", ")}.` : "";
    const note = missing > 0 ? `${missing} ${missing === 1 ? "stop" : "stops"} short.${dietNote}`.trim() : dietNote.trim() || null;
    if (missing > 0) notices.push(`Day ${day.dayNumber} is ${missing} ${missing === 1 ? "stop" : "stops"} short.`);
    resultDays.push({
      dayId: day.id,
      dayNumber: day.dayNumber,
      date: day.date,
      stops: chosen,
      removedPlaceIds,
      note,
      openSlots: missed.filter((slot) => !chosen.some((stop) => stop.slot === slot && stop.suggested)),
    });
  }

  const suggestedCount = resultDays.reduce((sum, day) => sum + day.stops.filter((stop) => stop.suggested).length, 0);
  if (suggestedCount > 0) notices.push(`${suggestedCount} suggested ${suggestedCount === 1 ? "place is" : "places are"} not on the map until you accept.`);
  const summary =
    unplaced.length > 0
      ? `Proposal ready. ${unplaced.length} must-see ${unplaced.length === 1 ? "place was" : "places were"} left unplaced.`
      : "Proposal ready. Nothing is saved until you accept it.";

  const result: PlanProposalResult = { summary, notices, days: resultDays, unplaced, swap: null };
  assertProposalPlaces(result, new Set(input.places.map((place) => place.id)));
  return result;
}

export function assertProposalPlaces(result: PlanProposalResult, savedIds: ReadonlySet<string>): void {
  for (const day of result.days) {
    for (const stop of day.stops) {
      if (stop.suggested) {
        if (!stop.suggestion?.googlePlaceId) throw new Error("A suggested stop needs a Google place.");
        continue;
      }
      if (!stop.placeId || !savedIds.has(stop.placeId)) {
        throw new Error("Generated stop is not a place saved on this map.");
      }
    }
    for (const id of day.removedPlaceIds) {
      if (!savedIds.has(id)) throw new Error("Generated stop is not a place saved on this map.");
    }
  }
  for (const item of result.unplaced) {
    if (item.placeId && item.name !== "Must-see" && !savedIds.has(item.placeId)) {
      throw new Error("Generated stop is not a place saved on this map.");
    }
  }
}

export function swapOptions(input: {
  day: PlannerDay;
  slot: StopSlot;
  current: PlannerPlace;
  places: PlannerPlace[];
  suggestions?: PlannerSuggestion[];
  settings: PlanSettings;
  dietary?: string[];
}): SwapAlternative[] {
  const needs = dietNeeds(input.settings, input.dietary ?? []);
  const rank = rankSourcesEnabled(input.settings);
  const saved = input.places
    .filter((place) => place.id !== input.current.id)
    .filter((place) => slotFit(place, input.slot) > 0)
    .filter((place) => !MEALS.has(input.slot) || meetsDiet(place, needs))
    .filter((place) => hoursFor(place, input.day.date, input.slot) !== "closed")
    .map((place) => ({
      place,
      meters: Math.round(distanceMeters(input.current, place)),
      score: scorePlace(place, input.slot, input.day, [input.day], input.settings, rank),
    }))
    .filter((item) => Number.isFinite(item.score))
    .sort((a, b) => a.meters - b.meters || b.score - a.score || a.place.name.localeCompare(b.place.name));

  const alternatives: SwapAlternative[] = saved.slice(0, 5).map((item) => ({
    placeId: item.place.id,
    suggestion: null,
    name: item.place.name,
    reason: `${Math.max(1, Math.round(item.meters / 80))} min away · ${item.place.sourceBadge ?? input.slot}`,
    meters: item.meters,
    sourceBadge: item.place.sourceBadge,
    verdictScore: item.place.verdictScore ?? null,
    verdictWarnings: item.place.verdictWarnings ?? [],
    suggested: false,
    hoursStatus: hoursFor(item.place, input.day.date, input.slot),
    slot: input.slot,
    durationMin: durationFor(input.slot, input.settings.pace ?? "Balanced", null),
  }));

  if (alternatives.length < 3) {
    for (const suggestion of input.suggestions ?? []) {
      if (alternatives.length >= 5) break;
      if (slotFit(suggestion, input.slot) <= 0) continue;
      if (MEALS.has(input.slot) && !meetsDiet(suggestion, needs)) continue;
      if (hoursFor(suggestion, input.day.date, input.slot) === "closed") continue;
      const meters = Math.round(distanceMeters(input.current, suggestion));
      alternatives.push({
        placeId: null,
        suggestion,
        name: suggestion.name,
        reason: `Suggested · ${Math.max(1, Math.round(meters / 80))} min away`,
        meters,
        sourceBadge: suggestion.sourceBadge,
        suggested: true,
        hoursStatus: hoursFor(suggestion, input.day.date, input.slot),
        slot: input.slot,
        durationMin: durationFor(input.slot, input.settings.pace ?? "Balanced", null),
      });
    }
  }
  return alternatives.slice(0, 5);
}
