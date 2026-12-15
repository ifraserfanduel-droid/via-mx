import "server-only";

import { randomUUID } from "node:crypto";

import { memberRole } from "@/lib/collab/service";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { DomainError } from "@/lib/domain/errors";
import type { AtlasRepository } from "@/lib/domain/repository";
import type {
  MapRecord,
  PlaceRecord,
  PlanProposalRecord,
  PlanProposalResult,
  ProposalSuggestion,
  StopSlot,
  TripDayRecord,
} from "@/lib/domain/types";
import { lookupExternalPlace, searchPlaces } from "@/lib/google/places";
import { parseWeekdayHours } from "@/lib/plan/hours";
import { bestSlot, buildProposal, swapOptions, type PlannerDay, type PlannerPlace, type PlannerSuggestion } from "@/lib/plan/planner";
import { unionDietary } from "@/lib/profile/model";
import { badgeForSources, independentSourceCount } from "@/lib/sources/present";
import { toPriceLevel } from "@/lib/places/taxonomy";
import { placeRankingSignals } from "@/lib/verdicts/present";
import type { SourceVerdictRecord } from "@/lib/verdicts/types";

const HOUR = 60 * 60 * 1000;
const HOURS_TTL = 30 * 24 * HOUR;
const RATE_LIMIT = 20;

const SLOT_QUERY: Record<StopSlot, string> = {
  breakfast: "breakfast cafe",
  coffee: "coffee",
  morning: "museum",
  lunch: "lunch",
  afternoon: "beach or park",
  dinner: "dinner",
  evening: "cocktail bar",
};

export async function createGeneratedProposal(
  repo: AtlasRepository,
  userId: string,
  mapId: string,
  input: { dayId?: string | null; kind?: "generate" | "regenerate" },
): Promise<PlanProposalRecord> {
  const map = await requireEditableMap(repo, userId, mapId);
  await assertRate(repo, userId);
  const bundle = await loadPlanning(repo, map);
  const dayIds = input.dayId ? [input.dayId] : undefined;
  if (input.dayId && !bundle.days.some((day) => day.id === input.dayId)) {
    throw new DomainError("NOT_FOUND", "Trip day not found.");
  }
  await refreshStaleHours(repo, bundle.places);
  const places = toPlannerPlaces(bundle);
  const days = toPlannerDays(bundle);
  let result = buildProposal({
    days,
    places,
    settings: map.planSettings,
    dietary: bundle.dietary,
    dayIds,
  });
  const open = result.days.flatMap((day) => day.openSlots);
  if (open.length > 0) {
    const suggestions = await suggestionsFor(bundle, open);
    if (suggestions.length > 0) {
      result = buildProposal({
        days,
        places,
        suggestions,
        settings: map.planSettings,
        dietary: bundle.dietary,
        dayIds,
      });
    } else {
      result.notices.push("No Google suggestions were available, so the short days stay short.");
    }
  }
  return saveProposal(repo, map, userId, input.dayId ? "regenerate" : input.kind ?? "generate", { dayId: input.dayId ?? null }, result);
}

export async function createSwapProposal(
  repo: AtlasRepository,
  userId: string,
  mapId: string,
  stopId: string,
): Promise<PlanProposalRecord> {
  const map = await requireEditableMap(repo, userId, mapId);
  await assertRate(repo, userId);
  const bundle = await loadPlanning(repo, map);
  const stop = bundle.stops.find((item) => item.id === stopId);
  const day = bundle.days.find((item) => item.id === stop?.dayId);
  const place = bundle.places.find((item) => item.id === stop?.placeId);
  if (!stop || !day || !place) throw new DomainError("NOT_FOUND", "Stop not found.");
  const plannerDay = toPlannerDays(bundle).find((item) => item.id === day.id);
  const current = toPlannerPlaces(bundle).find((item) => item.id === place.id);
  if (!plannerDay || !current) throw new DomainError("NOT_FOUND", "Stop not found.");
  const slot = stop.slot ?? bestSlot(current, stop.timeLabel ?? stop.plannedStart);
  let suggestions: PlannerSuggestion[] = [];
  const first = swapOptions({
    day: plannerDay,
    slot,
    current,
    places: toPlannerPlaces(bundle),
    settings: map.planSettings,
    dietary: bundle.dietary,
  });
  if (first.length < 3 && day.baseLat != null && day.baseLng != null) {
    suggestions = await suggestionsFor(bundle, [slot], { lat: day.baseLat, lng: day.baseLng });
  }
  const alternatives = swapOptions({
    day: plannerDay,
    slot,
    current,
    places: toPlannerPlaces(bundle),
    suggestions,
    settings: map.planSettings,
    dietary: bundle.dietary,
  }).slice(0, 5);
  const result: PlanProposalResult = {
    summary: alternatives.length > 0 ? `Another ${slot} nearby.` : `No other ${slot} fits this stop.`,
    notices: alternatives.some((item) => item.suggested) ? ["Suggested places are added to the map only if you choose one."] : [],
    days: [],
    unplaced: [],
    swap: { stopId: stop.id, dayId: day.id, currentPlaceId: place.id, alternatives },
  };
  return saveProposal(repo, map, userId, "swap", { stopId, slot }, result);
}

export async function acceptProposal(
  repo: AtlasRepository,
  userId: string,
  mapId: string,
  proposalId: string,
  choice?: number | null,
): Promise<void> {
  const map = await requireEditableMap(repo, userId, mapId);
  const proposal = await repo.getProposal(proposalId);
  if (!proposal || proposal.mapId !== map.id) throw new DomainError("NOT_FOUND", "Proposal not found.");
  if (proposal.status !== "pending") throw new DomainError("INVALID", "This proposal has already been decided.");
  if (proposal.kind === "swap") {
    await acceptSwap(repo, userId, map, proposal, choice ?? 0);
  } else {
    await acceptDays(repo, userId, map, proposal);
  }
  await repo.updateProposal(proposal.id, { status: "accepted", decidedAt: new Date().toISOString() });
  const { refreshLegs } = await import("@/lib/domain/service");
  await refreshLegs(repo, userId, map.id);
}

export async function discardProposal(repo: AtlasRepository, userId: string, mapId: string, proposalId: string): Promise<void> {
  const map = await requireEditableMap(repo, userId, mapId);
  const proposal = await repo.getProposal(proposalId);
  if (!proposal || proposal.mapId !== map.id) throw new DomainError("NOT_FOUND", "Proposal not found.");
  if (proposal.status !== "pending") return;
  await repo.updateProposal(proposal.id, { status: "discarded", decidedAt: new Date().toISOString() });
}

async function acceptDays(
  repo: AtlasRepository,
  userId: string,
  map: MapRecord,
  proposal: PlanProposalRecord,
): Promise<void> {
  const stops = await repo.stopsForMap(map.id);
  for (const day of proposal.result.days) {
    const current = stops.filter((stop) => stop.dayId === day.dayId).sort((a, b) => a.sortOrder - b.sortOrder);
    const locked = new Map(current.filter((stop) => stop.locked).map((stop) => [stop.placeId, stop]));
    for (const stop of current) {
      if (!stop.locked) await repo.deleteStop(stop.id);
    }
    const ordered: string[] = [];
    let sort = 0;
    for (const draft of day.stops) {
      if (draft.locked && draft.placeId && locked.has(draft.placeId)) {
        const kept = locked.get(draft.placeId)!;
        ordered.push(kept.id);
        sort += 1;
        continue;
      }
      const placeId = draft.placeId ?? (draft.suggestion ? await saveSuggestion(repo, userId, map, draft.suggestion) : null);
      if (!placeId) continue;
      const id = randomUUID();
      await repo.insertStop({
        id,
        dayId: day.dayId,
        placeId,
        sortOrder: sort,
        timeLabel: draft.plannedStart,
        notes: draft.reason,
        locked: false,
        durationMin: draft.durationMin,
        slot: draft.slot,
        plannedStart: draft.plannedStart,
        travelFromPrevMin: null,
        travelMode: null,
        source: "generated",
        hoursStatus: draft.hoursStatus,
      });
      ordered.push(id);
      sort += 1;
    }
    if (ordered.length > 0) await repo.setStopOrder(day.dayId, ordered);
  }
}

async function acceptSwap(
  repo: AtlasRepository,
  userId: string,
  map: MapRecord,
  proposal: PlanProposalRecord,
  choice: number,
): Promise<void> {
  const swap = proposal.result.swap;
  if (!swap) throw new DomainError("INVALID", "This proposal is not a swap.");
  const alternative = swap.alternatives[choice];
  if (!alternative) throw new DomainError("INVALID", "Choose one of the listed alternatives.");
  const stop = await repo.getStop(swap.stopId);
  if (!stop) throw new DomainError("NOT_FOUND", "Stop not found.");
  const placeId = alternative.placeId ?? (alternative.suggestion ? await saveSuggestion(repo, userId, map, alternative.suggestion) : null);
  if (!placeId) throw new DomainError("INVALID", "That alternative has no place.");
  const dayStops = (await repo.stopsForMap(map.id)).filter((item) => item.dayId === stop.dayId).sort((a, b) => a.sortOrder - b.sortOrder);
  await repo.deleteStop(stop.id);
  const id = randomUUID();
  await repo.insertStop({
    ...stop,
    id,
    placeId,
    notes: alternative.reason,
    slot: alternative.slot,
    durationMin: alternative.durationMin,
    source: "swapped",
    hoursStatus: alternative.hoursStatus,
    locked: false,
  });
  const ordered = dayStops.map((item) => (item.id === stop.id ? id : item.id));
  await repo.setStopOrder(stop.dayId, ordered);
}

async function saveSuggestion(
  repo: AtlasRepository,
  userId: string,
  map: MapRecord,
  suggestion: ProposalSuggestion,
): Promise<string> {
  const places = await repo.placesForMap(map.id);
  const existing = places.find((place) => place.googlePlaceId === suggestion.googlePlaceId);
  if (existing) return existing.id;
  const { addPlace } = await import("@/lib/domain/service");
  const lists = await repo.listsForMap(map.id);
  const listId = lists[0]?.id;
  if (!listId) throw new DomainError("INVALID", "Add a list before accepting a suggested place.");
  const saved = await addPlace(repo, userId, {
    listId,
    googlePlaceId: suggestion.googlePlaceId,
    name: suggestion.name,
    address: suggestion.address,
    lat: suggestion.lat,
    lng: suggestion.lng,
    rating: suggestion.rating,
    userRatingsTotal: suggestion.userRatingsTotal,
    priceLevel: suggestion.priceLevel,
    weekdayHours: suggestion.weekdayHours,
    tags: suggestion.tags,
    primaryType: suggestion.primaryType,
    sources: [{ type: "google", addedVia: "app", title: "Suggested while planning" }],
  });
  return saved.id;
}

async function saveProposal(
  repo: AtlasRepository,
  map: MapRecord,
  userId: string,
  kind: PlanProposalRecord["kind"],
  input: Record<string, unknown>,
  result: PlanProposalResult,
): Promise<PlanProposalRecord> {
  const pending = await repo.pendingProposal(map.id);
  if (pending) await repo.updateProposal(pending.id, { status: "discarded", decidedAt: new Date().toISOString() });
  const proposal: PlanProposalRecord = {
    id: randomUUID(),
    mapId: map.id,
    createdBy: userId,
    kind,
    status: "pending",
    input,
    result,
    model: "rules",
    createdAt: new Date().toISOString(),
    decidedAt: null,
  };
  await repo.insertProposal(proposal);
  return proposal;
}

async function assertRate(repo: AtlasRepository, userId: string): Promise<void> {
  const count = await repo.recentProposalCount(userId, new Date(Date.now() - HOUR).toISOString());
  if (count >= RATE_LIMIT) {
    throw new DomainError("RATE_LIMIT", "Too many plans in the last hour. The current plan is unchanged. Try again shortly.");
  }
}

async function requireEditableMap(repo: AtlasRepository, userId: string, mapId: string): Promise<MapRecord> {
  const owned = await repo.getMapForOwner(userId, mapId);
  if (owned) return owned;
  const role = await memberRole(userId, mapId);
  if (!role) throw new DomainError("NOT_FOUND", "Map not found.");
  if (role === "viewer") throw new DomainError("FORBIDDEN", "You can view this trip, not edit it.");
  const map = await repo.getMapById(mapId);
  if (!map) throw new DomainError("NOT_FOUND", "Map not found.");
  return map;
}

interface PlanningBundle {
  places: PlaceRecord[];
  days: TripDayRecord[];
  stops: Awaited<ReturnType<AtlasRepository["stopsForMap"]>>;
  lists: Awaited<ReturnType<AtlasRepository["listsForMap"]>>;
  sources: Awaited<ReturnType<AtlasRepository["sourcesForMap"]>>;
  verdicts: SourceVerdictRecord[];
  settings: MapRecord["planSettings"];
  dietary: string[];
}

async function loadPlanning(repo: AtlasRepository, map: MapRecord): Promise<PlanningBundle> {
  const [places, days, stops, lists, sources, verdicts, people] = await Promise.all([
    repo.placesForMap(map.id),
    repo.daysForMap(map.id),
    repo.stopsForMap(map.id),
    repo.listsForMap(map.id),
    repo.sourcesForMap(map.id),
    repo.verdictsForMap(map.id),
    memberIds(repo, map),
  ]);
  const diets = await dietaryLists(people);
  const dietary = unionDietary([map.planSettings.dietary ?? [], ...diets], map.tripBrief.dietaryOverride);
  return { places, days, stops, lists, sources, verdicts, settings: map.planSettings, dietary };
}

async function memberIds(repo: AtlasRepository, map: MapRecord): Promise<string[]> {
  const { listTripPeople } = await import("@/lib/collab/service");
  const { members } = await listTripPeople({ userId: map.ownerId, displayName: null, repo }, map.id);
  const ids = members.map((member) => member.userId);
  return ids.length > 0 ? ids : [map.ownerId];
}

async function dietaryLists(userIds: string[]): Promise<string[][]> {
  const { isSupabaseConfigured } = await import("@/lib/env");
  if (!isSupabaseConfigured()) {
    const { readDemoProfile } = await import("@/lib/demo/file-repo");
    const profile = await readDemoProfile();
    return userIds.map((id) => (id === DEMO_USER_ID ? profile.tasteProfile.dietary : []));
  }
  const { loadProfileForUser } = await import("@/lib/profile/service");
  const lists: string[][] = [];
  for (const id of userIds) {
    try {
      lists.push((await loadProfileForUser(id)).tasteProfile.dietary);
    } catch {
      lists.push([]);
    }
  }
  return lists;
}

async function refreshStaleHours(repo: AtlasRepository, places: PlaceRecord[]): Promise<void> {
  let refreshed = 0;
  for (const place of places) {
    if (refreshed >= 8) break;
    if (!place.googlePlaceId || place.googlePlaceId.startsWith("demo:")) continue;
    const fetched = place.hoursFetchedAt ? Date.parse(place.hoursFetchedAt) : 0;
    const stale = !Number.isFinite(fetched) || Date.now() - fetched > HOURS_TTL;
    if (!stale && place.weekdayHours.length > 0) continue;
    try {
      const found = await lookupExternalPlace(place.googlePlaceId);
      if (!found) continue;
      const hours = found.weekdayHours ?? [];
      await repo.patchPlace(place.id, {
        weekdayHours: hours,
        openingPeriods: parseWeekdayHours(hours),
        hoursFetchedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      place.weekdayHours = hours;
      refreshed += 1;
    } catch {
      // Unknown hours stay plannable.
    }
  }
}

async function suggestionsFor(
  bundle: PlanningBundle,
  slots: StopSlot[],
  around?: { lat: number; lng: number },
): Promise<PlannerSuggestion[]> {
  const savedGoogle = new Set(bundle.places.map((place) => place.googlePlaceId).filter(Boolean));
  const savedNames = new Set(bundle.places.map((place) => place.name.toLowerCase()));
  const queries = [...new Set(slots.map((slot) => SLOT_QUERY[slot]))].slice(0, 3);
  const point = around ?? bundle.days.find((day) => day.baseLat != null && day.baseLng != null);
  const suggestions: PlannerSuggestion[] = [];
  for (const query of queries) {
    try {
      const found = await searchPlaces({
        query,
        lat: point && "baseLat" in point ? point.baseLat ?? undefined : point?.lat,
        lng: point && "baseLng" in point ? point.baseLng ?? undefined : point?.lng,
        radiusMeters: 4000,
        maxResults: 5,
      });
      for (const item of found.results) {
        if (savedGoogle.has(item.googlePlaceId) || savedNames.has(item.name.toLowerCase())) continue;
        if (suggestions.some((suggestion) => suggestion.googlePlaceId === item.googlePlaceId)) continue;
        suggestions.push({
          googlePlaceId: item.googlePlaceId,
          name: item.name,
          lat: item.lat,
          lng: item.lng,
          address: item.address,
          rating: item.rating,
          userRatingsTotal: item.userRatingsTotal,
          priceLevel: toPriceLevel(item.priceLevel),
          weekdayHours: item.weekdayHours,
          tags: item.types ?? [],
          primaryType: item.primaryType ?? null,
          independentSources: 0,
          sourceBadge: null,
        });
      }
    } catch {
      // Suggestions are optional.
    }
  }
  return suggestions;
}

function toPlannerPlaces(bundle: PlanningBundle): PlannerPlace[] {
  const lists = new Map(bundle.lists.map((list) => [list.id, list.name]));
  return bundle.places.map((place) => {
    const sources = bundle.sources.filter((source) => source.placeId === place.id);
    const verdicts = bundle.verdicts.filter((verdict) => verdict.placeId === place.id);
    const ranking = placeRankingSignals(sources, verdicts, bundle.settings);
    return {
      id: place.id,
      name: place.name,
      lat: place.lat,
      lng: place.lng,
      tags: place.tags,
      icon: place.icon,
      listName: lists.get(place.listId) ?? null,
      rating: place.rating,
      userRatingsTotal: place.userRatingsTotal,
      priceLevel: place.priceLevel,
      weekdayHours: place.weekdayHours,
      isFavorite: place.isFavorite,
      visited: place.visited,
      independentSources: independentSourceCount(sources, bundle.settings),
      sourceBadge: ranking.sourceBadge ?? badgeForSources(sources, bundle.settings),
      verdictScore: ranking.verdictScore,
      engagementScore: ranking.engagementScore,
      verdictWarnings: ranking.verdictWarnings,
    };
  });
}

function toPlannerDays(bundle: PlanningBundle): PlannerDay[] {
  return bundle.days.map((day) => ({
    id: day.id,
    dayNumber: day.dayNumber,
    date: day.date,
    dayStart: day.dayStart ?? "08:30",
    dayEnd: day.dayEnd ?? "22:00",
    base: day.baseLat != null && day.baseLng != null ? { lat: day.baseLat, lng: day.baseLng, name: day.baseName } : null,
    locked: bundle.stops
      .filter((stop) => stop.dayId === day.id && stop.locked)
      .map((stop) => ({
        placeId: stop.placeId,
        slot: stop.slot,
        sortOrder: stop.sortOrder,
        durationMin: stop.durationMin,
        timeLabel: stop.timeLabel,
      })),
    currentPlaceIds: bundle.stops.filter((stop) => stop.dayId === day.id).map((stop) => stop.placeId),
  }));
}
