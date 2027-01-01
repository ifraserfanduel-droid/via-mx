"use server";

import type { KeptPlace, SavedPlace } from "@via-mx/shared/domain/trip-places";
import { redirect } from "next/navigation";

import { acceptedTerms } from "@via-mx/shared/profile/setup";

import { getActor, type Actor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import {
  addItineraryStop,
  addPlace,
  addPlaceSource,
  moveStopToDay,
  refreshLegs,
  saveImportedLink,
  setupPlan,
  updateStopPlan,
  addSuggestedPlaces,
  type SuggestedPlaceInput,
  createList,
  createMap,
  createPersonalApiKey,
  deleteOwnedList,
  deleteOwnedMap,
  deleteOwnedPlace,
  deleteTripDay,
  listApiKeys,
  listOwnedMaps,
  loadBundle,
  loadOwnerStats,
  loadSnapshot,
  loadView,
  addSavedPlacesToTrip,
  savedPlacesForTrip,
  takePlaceOffTrip,
  fileAddedPlaces,
  keepPlaceFromTrip,
  shareMyNote,
  shareNotesOnTrip,
  markVisited,
  removeItineraryStop,
  reorderItineraryStops,
  revokePersonalApiKey,
  setMapSharing,
  updateList,
  updateMap,
  updatePlace,
  upsertTripDay,
  type AddPlaceInput,
  type CreateMapInput,
} from "@/lib/domain/service";
import type { AtlasBundle, AtlasSnapshot, PlanSettings, SourceDraft, TravelMode } from "@/lib/domain/types";
import type { PlaceToSave } from "@/lib/sources/post";
import { listDeletedPlaces, restorePlace, type DeletedPlace } from "@/lib/deleted/service";
import { allowBackgroundCall, spendPlaceSearch } from "@/lib/places/allowance";
import { loadProfile, preferredMapId } from "@/lib/profile/service";
import { googleMapId, mapsBrowserKey, missingEnv } from "@/lib/env";
import { autocompletePlaces, nearbyPlace, previewPlace, searchPlaces, type PlaceSearchInput } from "@/lib/google/places";
import type { BootPayload } from "@/lib/domain/types";
import { createClient } from "@/lib/supabase/server";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

async function act<T>(work: (actor: Actor) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const actor = await getActor();
    if (!actor) return { ok: false, error: "Sign in to edit your maps." };
    return { ok: true, data: await work(actor) };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, error: error.message };
    console.error(error);
    const message = error instanceof Error ? error.message : "Something went wrong. Try again.";
    return { ok: false, error: message };
  }
}

async function bundle(actor: Actor, mapId: string): Promise<AtlasBundle> {
  return loadBundle(actor.repo, actor.userId, mapId);
}

async function loadSetup(actor: Actor): Promise<BootPayload["setup"]> {
  if (actor.mode === "demo") return { suggestedName: "", termsAccepted: true };
  const { data } = await (await createClient()).auth.getUser();
  const metadata = data.user?.user_metadata;
  return {
    suggestedName: typeof metadata?.full_name === "string" ? metadata.full_name : "",
    termsAccepted: acceptedTerms(metadata),
  };
}

export async function loadBoot(): Promise<BootPayload> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  const maps = await listOwnedMaps(actor.repo, actor.userId);
  const stats = await loadOwnerStats(actor.repo, actor.userId);
  const profile = await loadProfile(actor);
  const openingId = preferredMapId(maps);
  const snapshot = openingId ? await loadView(actor.repo, actor.userId, openingId) : null;
  return {
    mode: actor.mode,
    email: actor.email,
    displayName: actor.displayName,
    missing: missingEnv(),
    mapsKey: mapsBrowserKey(),
    googleMapId: googleMapId(),
    demoKey: actor.demoKey,
    maps,
    snapshot,
    stats,
    profile,
    setup: profile.onboardingCompleted ? null : await loadSetup(actor),
  };
}

export async function loadMapAction(mapId: string): Promise<ActionResult<AtlasSnapshot>> {
  return act((actor) => loadView(actor.repo, actor.userId, mapId));
}

export async function createMapAction(input: CreateMapInput): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    const map = await createMap(actor.repo, actor.userId, input);
    return bundle(actor, map.id);
  });
}

export async function updateMapAction(
  mapId: string,
  input: Parameters<typeof updateMap>[3],
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await updateMap(actor.repo, actor.userId, mapId, input);
    return bundle(actor, mapId);
  });
}

export async function shareMapAction(
  mapId: string,
  isPublic: boolean,
  shareScope: "all" | "visited",
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await setMapSharing(actor.repo, actor.userId, mapId, { isPublic, shareScope });
    return bundle(actor, mapId);
  });
}

export async function deleteMapAction(mapId: string): Promise<ActionResult<AtlasBundle | null>> {
  return act(async (actor) => {
    await deleteOwnedMap(actor.repo, actor.userId, mapId);
    const maps = await listOwnedMaps(actor.repo, actor.userId);
    const stats = await loadOwnerStats(actor.repo, actor.userId);
    const next = preferredMapId(maps);
    if (!next) return null;
    const snapshot = await loadView(actor.repo, actor.userId, next);
    return { snapshot, maps, stats };
  });
}

export async function createListAction(input: {
  mapId: string;
  name: string;
  emoji: string;
  color: string;
  description?: string;
}): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await createList(actor.repo, actor.userId, input);
    return bundle(actor, input.mapId);
  });
}

export async function updateListAction(
  mapId: string,
  listId: string,
  input: { name?: string; emoji?: string; color?: string; description?: string | null },
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await updateList(actor.repo, actor.userId, listId, input);
    return bundle(actor, mapId);
  });
}

export async function deleteListAction(mapId: string, listId: string): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await deleteOwnedList(actor.repo, actor.userId, listId);
    return bundle(actor, mapId);
  });
}

export async function searchPlacesAction(input: PlaceSearchInput) {
  return act(async (actor) => {
    await spendPlaceSearch(actor.userId);
    return searchPlaces(input);
  });
}

export async function lookupPlaceAction(placeId: string) {
  return act(async (actor) => {
    await spendPlaceSearch(actor.userId);
    const preview = await previewPlace(placeId);
    if (!preview) throw new DomainError("NOT_FOUND", "That place could not be found.");
    return preview;
  });
}

export async function nearbyPlaceAction(point: { lat: number; lng: number }) {
  return act(async (actor) => {
    await spendPlaceSearch(actor.userId);
    return nearbyPlace(point.lat, point.lng);
  });
}

export async function autocompletePlacesAction(input: { input: string; lat?: number; lng?: number }) {
  return act(async (actor) =>
    (await allowBackgroundCall(actor.userId, "autocomplete")) ? autocompletePlaces(input) : [],
  );
}

export async function addPlaceAction(mapId: string, input: AddPlaceInput): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    const place = await addPlace(actor.repo, actor.userId, input);
    await fileAddedPlaces(actor.repo, actor.userId, mapId, [place.id]);
    return bundle(actor, mapId);
  });
}

export async function addSuggestedPlacesAction(
  mapId: string,
  places: SuggestedPlaceInput[],
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await addSuggestedPlaces(actor.repo, actor.userId, mapId, places);
    return bundle(actor, mapId);
  });
}

export async function updatePlaceAction(
  mapId: string,
  placeId: string,
  input: Parameters<typeof updatePlace>[3],
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await updatePlace(actor.repo, actor.userId, placeId, input);
    return bundle(actor, mapId);
  });
}

export async function deletePlaceAction(mapId: string, placeId: string): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await deleteOwnedPlace(actor.repo, actor.userId, placeId);
    return bundle(actor, mapId);
  });
}

export async function savedPlacesForTripAction(mapId: string): Promise<ActionResult<SavedPlace[]>> {
  return act((actor) => savedPlacesForTrip(actor.repo, actor.userId, mapId));
}

export async function addSavedPlacesAction(mapId: string, placeIds: string[]): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await addSavedPlacesToTrip(actor.repo, actor.userId, mapId, placeIds);
    return bundle(actor, mapId);
  });
}

export async function takePlaceOffTripAction(mapId: string, placeId: string): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await takePlaceOffTrip(actor.repo, actor.userId, mapId, placeId);
    return bundle(actor, mapId);
  });
}

export async function keepPlaceAction(mapId: string, placeId: string): Promise<ActionResult<KeptPlace>> {
  return act((actor) => keepPlaceFromTrip(actor.repo, actor.userId, mapId, placeId));
}

export async function shareNotesOnTripAction(mapId: string, placeId: string, share: boolean): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await shareNotesOnTrip(actor.repo, actor.userId, mapId, placeId, share);
    return bundle(actor, mapId);
  });
}

export async function shareMyNoteAction(mapId: string, placeId: string, share: boolean): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await shareMyNote(actor.repo, actor.userId, placeId, share);
    return bundle(actor, mapId);
  });
}

/** Which trips would lose something if this place, or this whole map, were deleted. */
export async function tripsUsingAction(target: { placeId: string } | { mapId: string }): Promise<ActionResult<string[]>> {
  return act((actor) => actor.repo.tripsUsing(target));
}

export async function listDeletedPlacesAction(mapId: string): Promise<ActionResult<DeletedPlace[]>> {
  return act((actor) => listDeletedPlaces(actor, mapId));
}

export async function restorePlaceAction(mapId: string, placeId: string): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await restorePlace(actor, placeId);
    return bundle(actor, mapId);
  });
}

export async function markVisitedAction(
  mapId: string,
  input: Parameters<typeof markVisited>[2],
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await markVisited(actor.repo, actor.userId, input);
    return bundle(actor, mapId);
  });
}

export async function upsertDayAction(
  mapId: string,
  input: { dayNumber: number; date?: string | null; title?: string | null; notes?: string | null },
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await upsertTripDay(actor.repo, actor.userId, { mapId, ...input });
    return bundle(actor, mapId);
  });
}

export async function deleteDayAction(mapId: string, dayId: string): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await deleteTripDay(actor.repo, actor.userId, dayId);
    return bundle(actor, mapId);
  });
}

export async function addStopAction(
  mapId: string,
  input: { dayId: string; placeId: string; timeLabel?: string | null; notes?: string | null; confirmDuplicate?: boolean },
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await addItineraryStop(actor.repo, actor.userId, input);
    return bundle(actor, mapId);
  });
}

export async function moveStopAction(
  mapId: string,
  dayId: string,
  orderedStopIds: string[],
): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await reorderItineraryStops(actor.repo, actor.userId, dayId, orderedStopIds);
    return bundle(actor, mapId);
  });
}

export async function removeStopAction(mapId: string, stopId: string): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    await removeItineraryStop(actor.repo, actor.userId, stopId);
    return bundle(actor, mapId);
  });
}

export async function routeUrlAction(dayId: string, travelMode: TravelMode) {
  return act(async (actor) => {
    const { getDayRouteUrl } = await import("@/lib/domain/service");
    return getDayRouteUrl(actor.repo, actor.userId, dayId, travelMode);
  });
}

export async function listKeysAction() {
  return act((actor) => listApiKeys(actor.repo, actor.userId));
}

export async function createKeyAction(label: string) {
  return act((actor) => createPersonalApiKey(actor.repo, actor.userId, label));
}

export async function revokeKeyAction(keyId: string) {
  return act(async (actor) => {
    await revokePersonalApiKey(actor.repo, actor.userId, keyId);
    return listApiKeys(actor.repo, actor.userId);
  });
}

export async function setupPlanAction(
  mapId: string,
  input: { startDate: string; endDate: string; bases?: { date: string; name?: string | null; placeId?: string | null; lat?: number | null; lng?: number | null }[]; settings?: PlanSettings },
) {
  return act(async (actor) => {
    await setupPlan(actor.repo, actor.userId, mapId, input);
    await refreshLegs(actor.repo, actor.userId, mapId);
    return bundle(actor, mapId);
  });
}

export async function generatePlanAction(mapId: string, dayId?: string | null) {
  return act(async (actor) => {
    const { createGeneratedProposal } = await import("@/lib/plan/propose");
    await createGeneratedProposal(actor.repo, actor.userId, mapId, { dayId: dayId ?? null });
    return bundle(actor, mapId);
  });
}

export async function swapStopAction(mapId: string, stopId: string) {
  return act(async (actor) => {
    const { createSwapProposal } = await import("@/lib/plan/propose");
    await createSwapProposal(actor.repo, actor.userId, mapId, stopId);
    return bundle(actor, mapId);
  });
}

export async function acceptProposalAction(mapId: string, proposalId: string, choice?: number | null) {
  return act(async (actor) => {
    const { acceptProposal } = await import("@/lib/plan/propose");
    await acceptProposal(actor.repo, actor.userId, mapId, proposalId, choice);
    return bundle(actor, mapId);
  });
}

export async function discardProposalAction(mapId: string, proposalId: string) {
  return act(async (actor) => {
    const { discardProposal } = await import("@/lib/plan/propose");
    await discardProposal(actor.repo, actor.userId, mapId, proposalId);
    return bundle(actor, mapId);
  });
}

export async function refreshLegsAction(mapId: string, dayId?: string | null) {
  return act(async (actor) => {
    await refreshLegs(actor.repo, actor.userId, mapId, dayId);
    return bundle(actor, mapId);
  });
}

export async function updateStopPlanAction(
  mapId: string,
  stopId: string,
  patch: { locked?: boolean; durationMin?: number | null },
) {
  return act(async (actor) => {
    await updateStopPlan(actor.repo, actor.userId, stopId, patch);
    return bundle(actor, mapId);
  });
}

export async function moveStopToDayAction(mapId: string, stopId: string, targetDayId: string, confirmDuplicate = false) {
  return act(async (actor) => {
    await moveStopToDay(actor.repo, actor.userId, stopId, targetDayId, confirmDuplicate);
    await refreshLegs(actor.repo, actor.userId, mapId);
    return bundle(actor, mapId);
  });
}

export async function addPlaceSourceAction(mapId: string, placeId: string, sources: SourceDraft[], note?: string | null) {
  return act(async (actor) => {
    await addPlaceSource(actor.repo, actor.userId, placeId, sources, note?.trim() ? { kind: "personal", body: note.trim() } : null);
    return bundle(actor, mapId);
  });
}

export async function previewLinkAction(url: string) {
  return act(async (actor) => {
    const { previewImportedLink } = await import("@/lib/sources/import");
    return previewImportedLink(url, actor.userId);
  });
}

/** Opens the world map of everything saved, making it the first time. */
export async function openEverywhereAction(): Promise<ActionResult<AtlasBundle>> {
  return act(async (actor) => {
    const { ensureEverywhere } = await import("@/lib/everywhere/service");
    return bundle(actor, await ensureEverywhere(actor));
  });
}

export async function findPostPlacesAction(mapId: string, text: string) {
  return act(async (actor) => {
    const { findPostPlaces } = await import("@/lib/sources/post");
    return findPostPlaces(actor, mapId, text.slice(0, 8000));
  });
}

export async function savePostPlacesAction(mapId: string, input: { places: PlaceToSave[]; link: string | null; listId: string | null }) {
  return act(async (actor) => {
    const { savePostPlaces } = await import("@/lib/sources/post");
    const saved = await savePostPlaces(actor, mapId, input);
    return bundle(actor, saved.openMapId);
  });
}

export async function saveImportedLinkAction(
  mapId: string,
  input: {
    source: SourceDraft;
    placeId?: string | null;
    googlePlaceId?: string | null;
    name?: string | null;
    listId?: string | null;
    lat?: number | null;
    lng?: number | null;
    address?: string | null;
    note?: string | null;
  },
) {
  return act(async (actor) => {
    await saveImportedLink(actor.repo, actor.userId, { mapId, ...input });
    return bundle(actor, mapId);
  });
}
