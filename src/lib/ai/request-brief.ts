import { isLinkedList } from "@via-mx/shared/domain/trip-places";
import { inferSourceGuidedIntent, INTENT_SPECS, normalizeCityHintKey, sourceGuidanceFor } from "@via-mx/shared/ai/source-guided-ask";
import { servesFood } from "@via-mx/shared/places/serves-food";

import { PIN_CATALOG_MD } from "@/lib/ai/guide";
import {
  GROUP_RULE,
  HOURS_RULE,
  BOOKING_RULE,
  MENU_RULE,
  PIN_MIX_RULE,
  PLACE_NOTE_RULE,
  REFRESH_RULE,
  REQUEST_RULE,
  SAVED_FIRST_RULE,
  SEARCH_TITLE_RULE,
  SOURCES_RULE,
  TASTE_SUGGESTION_RULE,
  VEGAN_RULE,
  PRIVATE_TASTE_RULE,
  WHO_AND_HOW_RULE,
} from "@/lib/ai/planning-rules";
import { listPlaybookSummaries } from "@/lib/ai/playbooks";
import type { AtlasSnapshot, ClientMap, PlaceRecord } from "@/lib/domain/types";

export const REQUEST_KINDS = ["answer", "find", "plan", "log_visit", "edit"] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

const PLACE_LIMIT = 200;

type MapName = Pick<ClientMap, "id" | "title" | "destination"> & { isEverywhere?: boolean };

/** The map a request is about. A name that matches nothing is never swapped for another map. */
export function pickMap<T extends MapName>(maps: readonly T[], wanted: { id?: string; name?: string }): T | null {
  if (wanted.id) return maps.find((map) => map.id === wanted.id) ?? null;
  const name = wanted.name?.trim().toLowerCase();
  const usual = maps.filter((map) => !map.isEverywhere);
  if (!name) return usual.length === 1 ? usual[0] : null;
  const titled = maps.filter((map) => map.title.trim().toLowerCase() === name);
  const found = titled.length > 0 ? titled : maps.filter((map) => map.destination?.trim().toLowerCase() === name);
  return found.length === 1 ? found[0] : null;
}

function sourcesFor(request: string, map: Pick<ClientMap, "title" | "destination"> | null): string {
  const intent = inferSourceGuidedIntent(request) ?? "eat";
  const destination = map?.destination?.trim() || map?.title.trim() || "";
  const { categories, specialists } = sourceGuidanceFor(normalizeCityHintKey(destination, map?.title ?? ""), intent);
  const lines = [...categories, ...specialists].map((line) => `- ${line}`).join("\n");
  return `Where to look, then verify:\n${lines}\nIf no list on the map fits, create one called "${INTENT_SPECS[intent].listHint}".`;
}

/** Only the rules this request needs, so a quick question stays quick. */
export function rulesFor(input: {
  kind: RequestKind;
  request: string;
  map: Pick<ClientMap, "title" | "destination"> | null;
  shared: boolean;
  canEdit: boolean;
  dietary: readonly string[];
  suggestsTaste?: boolean;
  savedNearby?: boolean;
}): string {
  const adds = input.kind === "find" || input.kind === "plan" || input.kind === "edit";
  const rules = [
    "Carry on in the same turn and always finish with a written reply in the chat.",
    REQUEST_RULE,
    HOURS_RULE,
    PRIVATE_TASTE_RULE,
    "The taste, dietary list, and dealbreakers below already belong to this request. Apply them without asking the traveler to repeat them, and ask only when something you need is missing. `kept_back` names details left out because this kind of request rarely needs them. If the answer truly depends on one, call get_user_profile with that field.",
  ];
  if (input.kind === "answer" || input.kind === "edit") rules.push(REFRESH_RULE);
  if (!input.canEdit) rules.push("The traveler can only view this map. Do not try to change it.");
  if (input.kind === "find" || input.kind === "plan") {
    rules.push(
      WHO_AND_HOW_RULE,
      SOURCES_RULE,
      sourcesFor(input.request, input.map),
      `If one of these playbooks matches the request, call get_playbook with its slug and follow it: ${listPlaybookSummaries().map((item) => `${item.slug} (${item.title})`).join(", ")}.`,
    );
  }
  if (input.savedNearby) rules.push(SAVED_FIRST_RULE);
  if (adds || input.kind === "log_visit") {
    rules.push(
      "Call search_places before you add a place, and pass its googlePlaceId. Use an existing list when one fits. Every place and note needs sources, or provenance own_knowledge or friend_tip. If you found nothing better, the place's googleMapsUrl counts as a source of type google; say in the note that only Google backs it. When a save returns still_needed, finish those items before you reply.",
    );
  }
  if (adds) {
    rules.push(SEARCH_TITLE_RULE, PLACE_NOTE_RULE, MENU_RULE, BOOKING_RULE, PIN_MIX_RULE, PIN_CATALOG_MD);
    if (input.dietary.some((diet) => /^(vegan|vegetarian)$/i.test(diet))) rules.push(VEGAN_RULE);
  }
  if (adds && input.shared) rules.push(GROUP_RULE);
  if (input.kind === "plan") {
    rules.push(
      "To fill a trip, call generate_plan, show the proposal, and call accept_plan_proposal only after the traveler agrees. Follow trip_brief.stops in date order and keep stops walkable from the stay where you can.",
    );
  }
  if (input.kind === "log_visit") {
    rules.push("Call mark_visited with their notes, the date, and is_favorite when they loved it. Check it is the place they mean first.");
  }
  if (adds) rules.push("Close with a short summary: what you added and why, the sources you used, and any gaps.");
  if (input.suggestsTaste) rules.push(TASTE_SUGGESTION_RULE);
  return rules.join("\n\n");
}

/** What is already on the map, small enough to read on every request. */
export function mapDigest(snapshot: Pick<AtlasSnapshot, "lists" | "places">) {
  const listNames = new Map(snapshot.lists.map((list) => [list.id, list.name]));
  return {
    lists: snapshot.lists.map((list) => ({
      list_id: isLinkedList(list.id) ? null : list.id,
      name: list.name,
      places: snapshot.places.filter((place) => place.listId === list.id).length,
    })),
    places_total: snapshot.places.length,
    places_left_out: Math.max(0, snapshot.places.length - PLACE_LIMIT),
    places: snapshot.places.slice(0, PLACE_LIMIT).map((place) => ({
      place_id: place.id,
      google_place_id: place.googlePlaceId,
      name: place.name,
      list: listNames.get(place.listId) ?? null,
      tags: place.tags,
      visited: place.visited,
      favorite: place.isFavorite,
      ...(place.linked ? { from_city_of: place.linked.mine ? "traveler" : "someone else on the trip" } : {}),
    })),
  };
}

/** What a saved place still lacks. Returned with every save, so the gaps are seen whichever assistant is used. */
export function stillNeeded(place: Pick<PlaceRecord, "tags" | "priceLevel" | "icon" | "researchNotes" | "googlePlaceId">): string[] {
  const needs: string[] = [];
  if (!place.googlePlaceId) needs.push("This pin has no Google match, so its position and hours are unverified. Tell the traveler, or find it with search_places and save that result instead.");
  if (!place.icon) needs.push("Set icon with update_place.");
  if (place.priceLevel == null) needs.push("Set price_level 1–4 with update_place, if you can confirm it.");
  if (!place.researchNotes) needs.push("Add research_notes with update_place: why it fits, what to order, and the typical price per person.");
  if (servesFood(place)) needs.push('Call find_menu, then save the menu with add_place_note, starting the body with "Menu:". Skip it if you cannot find one.');
  return needs;
}
