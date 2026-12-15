import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as z from "zod/v4";

import {
  addItineraryStop,
  addPlace,
  bulkAddPlaces,
  createList,
  createMap,
  deleteOwnedList,
  deleteOwnedPlace,
  getDayRouteUrl,
  getItinerary,
  getOwnedPlace,
  listOwnedMaps,
  listPlaces,
  listVisitedPlaces,
  loadSnapshot,
  markVisited,
  removeItineraryStop,
  reorderItineraryStops,
  setMapSharing,
  backfillDietarySignals,
  setPlaceComposition,
  updateList,
  updateMap,
  addPlaceSource,
  saveImportedLink,
  updatePlace,
  upsertTripDay,
} from "@/lib/domain/service";
import type { AtlasRepository } from "@/lib/domain/repository";
import type { ClientMap, PlaceNoteRecord, PlaceRecord, PlaceSearchResult, PlaceSourceRecord, SourceDraft, TasteProfile, TravelMode } from "@/lib/domain/types";
import { defaultComposition, effectiveComposition } from "@/lib/places/composition";
import { localizeComposition, mapEmojiContext } from "@/lib/places/locale";
import { forMembersFromTags } from "@/lib/places/taxonomy";
import { getGroupPreferences } from "@/lib/profile/group";
import { listMapEvents, readThreadUrlForUser, recordMcpAction } from "@/lib/ai/activity";
import { VIA_MX_AI_GUIDE_MD } from "@/lib/ai/guide";
import { listPlaybookSummaries, renderPlaybook } from "@/lib/ai/playbooks";
import { lookupExternalPlace, searchPlaces } from "@/lib/google/places";
import { previewImportedLink } from "@/lib/sources/import";
import { resolveProvenance } from "@/lib/sources/policy";
import { loadProfileForUser, mergeUserTaste } from "@/lib/profile/service";

interface ToolActor {
  userId: string;
  repo: AtlasRepository;
  provider: string;
}

function presentMap(map: ClientMap) {
  const brief = map.tripBrief ?? {};
  const country = mapEmojiContext(map).countryCode;
  return {
    ...map,
    country_code: country,
    trip_brief: {
      ...brief,
      trip_type: brief.tripType ?? null,
      arrival: brief.arrival ?? null,
      departure: brief.departure ?? null,
      stops: brief.stops ?? [],
    },
  };
}

function presentPlace(
  place: PlaceRecord,
  map: { countryCode?: string | null; centerLat: number; centerLng: number },
  atlas?: { sources?: PlaceSourceRecord[]; notes?: PlaceNoteRecord[] },
) {
  const context = mapEmojiContext(map);
  const composition = effectiveComposition(place);
  const pin = localizeComposition(composition, place, context);
  return {
    ...place,
    composition: composition
      ? { slices: composition.slices, source: composition.source, note: composition.note ?? null }
      : null,
    pin: pin.map((slice) => ({ key: slice.key, weight: slice.weight, label: slice.labelKey })),
    for_members: forMembersFromTags(place.tags),
    sources: (atlas?.sources ?? []).filter((source) => source.placeId === place.id),
    notes: (atlas?.notes ?? []).filter((note) => note.placeId === place.id),
  };
}

function presentSearch(result: PlaceSearchResult) {
  const signals = {
    primaryType: result.primaryType,
    types: result.types,
    servesBeer: result.servesBeer,
    servesWine: result.servesWine,
    servesBreakfast: result.servesBreakfast,
    servesLunch: result.servesLunch,
    servesDinner: result.servesDinner,
    servesBrunch: result.servesBrunch,
    servesVegetarianFood: result.servesVegetarianFood,
    servesCocktails: result.servesCocktails,
  };
  return {
    ...result,
    suggested_composition: defaultComposition({ name: result.name, tags: result.types, signals }),
  };
}

const priceLevelInput = z.union([z.number().int().min(1).max(4), z.string()]);

const sourceInput = z.object({
  type: z.enum(["google", "x", "reddit", "instagram", "tiktok", "youtube", "blog", "friend", "ai_client"]),
  url: z.string().optional(),
  author_name: z.string().optional(),
  author_handle: z.string().optional(),
  title: z.string().optional(),
  snippet: z.string().optional(),
});

const provenanceInput = z.enum(["own_knowledge", "friend_tip"]).optional();

function ok(data: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(data, null, 2) }] };
}

function fail(error: unknown) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return { isError: true as const, content: [{ type: "text" as const, text: message }] };
}

async function run(work: () => Promise<unknown>) {
  try {
    return ok(await work());
  } catch (error) {
    return fail(error);
  }
}

export function registerViaMxTools(server: McpServer, actor: ToolActor) {
  const { repo, userId, provider } = actor;

  async function note(toolName: string, mapId: string | null, summary: string, metadata: Record<string, unknown> = {}) {
    await recordMcpAction({ userId, provider, mapId, toolName, summary, metadata });
  }

  function citedSources(
    input: {
      sources?: Array<{ type: SourceDraft["type"]; url?: string; author_name?: string; author_handle?: string; title?: string; snippet?: string }>;
      provenance?: "own_knowledge" | "friend_tip";
      friend_name?: string;
    },
    noteText?: string | null,
  ): SourceDraft[] {
    return resolveProvenance({
      sources: (input.sources ?? []).map((source) => ({
        type: source.type,
        url: source.url,
        authorName: source.author_name,
        authorHandle: source.author_handle,
        title: source.title,
        snippet: source.snippet,
        addedVia: "mcp",
      })),
      provenance: input.provenance,
      friendName: input.friend_name,
      note: noteText,
      via: "mcp",
      aiClientName: provider,
    });
  }

  server.registerTool(
    "get_ai_guide",
    {
      title: "Get the Via-MX AI guide",
      description: "Return the full Via-MX playbook as Markdown. Call this before recommending places or editing a map.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => ({ content: [{ type: "text" as const, text: VIA_MX_AI_GUIDE_MD }] }),
  );

  server.registerTool(
    "list_playbooks",
    {
      title: "List playbooks",
      description: "List Via-MX playbooks. When the user names one of these slugs, call get_playbook before you edit the map.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => run(async () => listPlaybookSummaries()),
  );

  server.registerTool(
    "get_playbook",
    {
      title: "Get playbook",
      description:
        "Return one playbook as Markdown. Call this first whenever the user names a slug such as michelin-dining, cuisine-hunt, or fill-filtered-spots, then follow it step by step. Pass cuisine for cuisine-hunt and filters for fill-filtered-spots.",
      inputSchema: {
        slug: z.string(),
        cuisine: z.string().optional().describe("Cuisine slug, such as mexican."),
        filters: z.array(z.string()).optional().describe("Every tag the places must match."),
        price_level: z.number().int().min(1).max(4).optional(),
        map_name: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) => {
      const markdown = renderPlaybook(input.slug, {
        cuisine: input.cuisine,
        filters: input.filters,
        priceLevel: input.price_level,
        mapName: input.map_name,
      });
      if (!markdown) return fail(new Error(`Unknown playbook "${input.slug}". Call list_playbooks.`));
      return { content: [{ type: "text" as const, text: markdown }] };
    },
  );

  server.registerTool(
    "list_maps",
    {
      title: "List maps",
      description: "List the signed-in traveler's maps. Each map is either a trip or a hometown city guide and includes trip_brief.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => run(async () => (await listOwnedMaps(repo, userId)).map(presentMap)),
  );

  server.registerTool(
    "get_user_profile",
    {
      title: "Get taste profile",
      description:
        "Read the signed-in traveler's own taste profile: dietary, food and drink vibes, interests, must-haves, budget, pace, companions, dealbreakers, and notes. For other people on a shared map, call get_group_preferences instead.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () =>
      run(async () => {
        const profile = await loadProfileForUser(userId);
        return {
          home_city: profile.homeCity,
          taste_profile: profile.tasteProfile,
          onboarding_completed: profile.onboardingCompleted,
          preferred_ai: profile.preferredAi,
          icon_mode: profile.iconMode,
        };
      }),
  );

  server.registerTool(
    "update_user_profile",
    {
      title: "Update taste profile",
      description: "Update the traveler's home city or merge fields into their taste profile. Omitted fields stay as they are.",
      inputSchema: {
        home_city: z.string().optional(),
        dietary: z.array(z.string()).optional(),
        food_vibe: z.array(z.string()).optional(),
        drink_vibe: z.array(z.string()).optional(),
        budget: z.string().optional(),
        pace: z.string().optional(),
        companions: z.array(z.string()).optional(),
        interests: z.array(z.string()).optional().describe("Beaches, Culture, Nightlife, Nature, Shopping, Wellness, Adventure."),
        must_haves: z.string().optional(),
        dealbreakers: z.string().optional(),
        notes: z.string().optional(),
        private_fields: z
          .array(z.string())
          .optional()
          .describe("notes, dealbreakers, mustHaves, or companions. Dietary is always shared with the group."),
      },
    },
    async (input) =>
      run(async () => {
        const patch: Partial<TasteProfile> = {};
        if (input.dietary !== undefined) patch.dietary = input.dietary;
        if (input.food_vibe !== undefined) patch.foodVibe = input.food_vibe;
        if (input.drink_vibe !== undefined) patch.drinkVibe = input.drink_vibe;
        if (input.budget !== undefined) patch.budget = input.budget;
        if (input.pace !== undefined) patch.pace = input.pace;
        if (input.companions !== undefined) patch.companions = input.companions;
        if (input.interests !== undefined) patch.interests = input.interests;
        if (input.must_haves !== undefined) patch.mustHaves = input.must_haves;
        if (input.dealbreakers !== undefined) patch.dealbreakers = input.dealbreakers;
        if (input.notes !== undefined) patch.notes = input.notes;
        if (input.private_fields !== undefined) patch.privateFields = input.private_fields;
        const profile = await mergeUserTaste(userId, patch, input.home_city);
        await note("update_user_profile", null, "Updated Taste Profile");
        return {
          home_city: profile.homeCity,
          taste_profile: profile.tasteProfile,
          onboarding_completed: profile.onboardingCompleted,
          preferred_ai: profile.preferredAi,
          icon_mode: profile.iconMode,
        };
      }),
  );

  server.registerTool(
    "get_map",
    {
      title: "Get map",
      description:
        "Load one map with its lists, saved places (each with sources and notes), trip days, itinerary stops, trip_brief (including dietaryOverride), member count, and the last 10 AI events. When member_count is more than 1, call get_group_preferences before planning.",
      inputSchema: { map_id: z.string().describe("Via-MX map id.") },
      annotations: { readOnlyHint: true },
    },
    async ({ map_id }) =>
      run(async () => {
        const snapshot = await loadSnapshot(repo, userId, map_id);
        const [aiEvents, thread] = await Promise.all([
          listMapEvents(userId, map_id, 10),
          readThreadUrlForUser(userId, map_id),
        ]);
        return {
          ...snapshot,
          map: presentMap(snapshot.map),
          places: snapshot.places.map((place) => presentPlace(place, snapshot.map, snapshot)),
          ai_events: aiEvents,
          ai_thread_url: thread,
        };
      }),
  );

  server.registerTool(
    "get_group_preferences",
    {
      title: "Get group preferences",
      description:
        "Planning view for every member of a map. Returns display name and taste profile only (dietary, vibes, interests, must-haves, budget, pace, companions, dealbreakers, notes). Fields a member marked private are omitted. Dietary is always included. The top-level dietary array is the hard union of every member's dietary list and trip_brief.dietaryOverride. None does not cancel another person's diet. Other tastes are soft. Map members only.",
      inputSchema: { map_id: z.string().describe("Via-MX map id.") },
      annotations: { readOnlyHint: true },
    },
    async ({ map_id }) => run(async () => getGroupPreferences({ userId, repo, displayName: null }, map_id)),
  );

  server.registerTool(
    "list_places",
    {
      title: "List places",
      description:
        "List saved places on a map, including icon, tags, price_level, composition (eighths, source default|ai|user), the localized pin, and each place's sources and notes. Optional tags use AND. Optional list_id limits the result to one list.",
      inputSchema: {
        map_id: z.string(),
        list_id: z.string().optional(),
        tags: z.array(z.string()).optional().describe("Every tag must be present."),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) =>
      run(async () => {
        const snapshot = await loadSnapshot(repo, userId, input.map_id);
        const places = await listPlaces(repo, userId, { mapId: input.map_id, listId: input.list_id, tags: input.tags });
        return places.map((place) => presentPlace(place, snapshot.map, snapshot));
      }),
  );

  server.registerTool(
    "get_map_activity",
    {
      title: "Get map activity",
      description: "Return the last 10 prompts launched and MCP edits for one map, newest first.",
      inputSchema: { map_id: z.string().describe("Via-MX map id.") },
      annotations: { readOnlyHint: true },
    },
    async ({ map_id }) =>
      run(async () => {
        await loadSnapshot(repo, userId, map_id);
        return listMapEvents(userId, map_id, 10);
      }),
  );

  server.registerTool(
    "create_map",
    {
      title: "Create map",
      description:
        "Create a trip (destination plus optional dates) or a hometown city guide. When center coordinates are omitted, the destination (or the title) is geocoded so the map does not open on 0, 0. New maps are private until set_map_sharing is called.",
      inputSchema: {
        title: z.string().describe("Short map title."),
        kind: z.enum(["trip", "hometown"]).describe("trip for a dated visit, hometown for an ongoing city guide."),
        destination: z.string().optional().describe("City or region the map is about."),
        description: z.string().optional(),
        start_date: z.string().optional().describe("YYYY-MM-DD."),
        end_date: z.string().optional().describe("YYYY-MM-DD."),
        center_lat: z.number().optional(),
        center_lng: z.number().optional(),
        cover_emoji: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const map = await createMap(repo, userId, {
          title: input.title,
          kind: input.kind,
          destination: input.destination,
          description: input.description,
          startDate: input.start_date,
          endDate: input.end_date,
          centerLat: input.center_lat,
          centerLng: input.center_lng,
          coverEmoji: input.cover_emoji,
        });
        await note("create_map", map.id, `Created map ${map.title}`, { title: map.title });
        return loadSnapshot(repo, userId, map.id);
      }),
  );

  server.registerTool(
    "update_map",
    {
      title: "Update map",
      description: "Change a map's title, kind, destination, dates, description, center, or cover icon. The share slug stays the same.",
      inputSchema: {
        map_id: z.string(),
        title: z.string().optional(),
        kind: z.enum(["trip", "hometown"]).optional(),
        destination: z.string().nullable().optional(),
        description: z.string().nullable().optional(),
        start_date: z.string().nullable().optional(),
        end_date: z.string().nullable().optional(),
        center_lat: z.number().optional(),
        center_lng: z.number().optional(),
        cover_emoji: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const map = await updateMap(repo, userId, input.map_id, {
          title: input.title,
          kind: input.kind,
          destination: input.destination,
          description: input.description,
          startDate: input.start_date,
          endDate: input.end_date,
          centerLat: input.center_lat,
          centerLng: input.center_lng,
          coverEmoji: input.cover_emoji,
        });
        await note("update_map", map.id, `Updated map ${map.title}`);
        return map;
      }),
  );

  server.registerTool(
    "set_map_sharing",
    {
      title: "Set map sharing",
      description:
        "Publish or unpublish a map. share_scope all shows every place. share_scope visited shows only places marked visited. Research notes and personal notes on visible places are included on the public page.",
      inputSchema: {
        map_id: z.string(),
        is_public: z.boolean(),
        share_scope: z.enum(["all", "visited"]).optional(),
      },
    },
    async (input) =>
      run(() =>
        setMapSharing(repo, userId, input.map_id, {
          isPublic: input.is_public,
          shareScope: input.share_scope,
        }),
      ),
  );

  server.registerTool(
    "list_lists",
    {
      title: "List lists",
      description: "List the icon lists on a map, such as Food, Coffee, or Sights.",
      inputSchema: { map_id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ map_id }) => run(async () => (await loadSnapshot(repo, userId, map_id)).lists),
  );

  server.registerTool(
    "create_list",
    {
      title: "Create list",
      description: "Create a colored icon list on a map. Places added to the list use this icon and color on the map.",
      inputSchema: {
        map_id: z.string(),
        name: z.string(),
        emoji: z.string().describe("Icon id such as tacos, coffee, or museum. A legacy emoji is accepted and stored as an icon id."),
        color: z.string().describe("Hex color like #c24d2c."),
        description: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const list = await createList(repo, userId, {
          mapId: input.map_id,
          name: input.name,
          emoji: input.emoji,
          color: input.color,
          description: input.description,
        });
        await note("create_list", list.mapId, `Created list ${list.name}`, { list_id: list.id });
        return list;
      }),
  );

  server.registerTool(
    "update_list",
    {
      title: "Update list",
      description: "Rename a list or change its icon, color, or description.",
      inputSchema: {
        list_id: z.string(),
        name: z.string().optional(),
        emoji: z.string().optional(),
        color: z.string().optional(),
        description: z.string().nullable().optional(),
      },
    },
    async (input) =>
      run(() =>
        updateList(repo, userId, input.list_id, {
          name: input.name,
          emoji: input.emoji,
          color: input.color,
          description: input.description,
        }),
      ),
  );

  server.registerTool(
    "delete_list",
    {
      title: "Delete list",
      description: "Delete a list and the places on it, including any itinerary stops that used those places.",
      inputSchema: { list_id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ list_id }) =>
      run(async () => {
        await deleteOwnedList(repo, userId, list_id);
        return { deleted: true, list_id };
      }),
  );

  server.registerTool(
    "search_places",
    {
      title: "Search places",
      description:
        "Search Google Places API (New) by text, with optional location bias, minimum rating, place type, and open-now filter. Returns ratings, review counts, hours, address, coordinates, and place id. Without a Google key, returns Via-MX's demo catalog and labels source as demo. Use the returned googlePlaceId with add_place.",
      inputSchema: {
        query: z.string().describe("What to look for, in the traveler's words."),
        lat: z.number().optional(),
        lng: z.number().optional(),
        radius_meters: z.number().optional(),
        min_rating: z.number().min(0).max(5).optional(),
        included_type: z.string().optional().describe("Google place type such as restaurant, cafe, bar, museum, or park."),
        open_now: z.boolean().optional(),
        max_results: z.number().int().min(1).max(20).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) =>
      run(async () => {
        const found = await searchPlaces({
          query: input.query,
          lat: input.lat,
          lng: input.lng,
          radiusMeters: input.radius_meters,
          minRating: input.min_rating,
          includedType: input.included_type,
          openNow: input.open_now,
          maxResults: input.max_results,
        });
        return { ...found, results: found.results.map(presentSearch) };
      }),
  );

  server.registerTool(
    "get_place_details",
    {
      title: "Get place details",
      description:
        "Load a saved Via-MX place by place_id, or fetch Google / demo details by google_place_id. Provide one of the two ids.",
      inputSchema: {
        place_id: z.string().optional().describe("Saved Via-MX place id."),
        google_place_id: z.string().optional().describe("Google place id, or a demo: id from search_places."),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) =>
      run(async () => {
        if (!input.place_id && !input.google_place_id) {
          throw new Error("Provide place_id or google_place_id.");
        }
        if (input.place_id) {
          const place = await getOwnedPlace(repo, userId, input.place_id);
          const map = await repo.getMapById(place.mapId);
          const [sources, notes, verdicts] = await Promise.all([
            repo.sourcesForMap(place.mapId),
            repo.notesForMap(place.mapId),
            repo.verdictsForMap(place.mapId),
          ]);
          const presented = presentPlace(place, map ?? { centerLat: place.lat, centerLng: place.lng, countryCode: null }, { sources, notes });
          const current = new Map<string, (typeof verdicts)[number]>();
          for (const verdict of [...verdicts].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))) {
            if (verdict.placeId === place.id && !current.has(verdict.sourceId)) current.set(verdict.sourceId, verdict);
          }
          return {
            ...presented,
            sources: (presented.sources as typeof sources).map((source) => ({
              ...source,
              current_verdict: current.get(source.id) ?? null,
            })),
            verdicts: [...current.values()],
          };
        }
        const details = await lookupExternalPlace(input.google_place_id!);
        if (!details) throw new Error("That place could not be found.");
        return presentSearch(details);
      }),
  );

  server.registerTool(
    "add_place",
    {
      title: "Add place",
      description:
        "Save a place onto a list. Pass google_place_id from search_places to copy rating, hours, and coordinates. Always set the best primary icon slug and multi-faceted tags from the AI guide, plus price_level 1–4. Pass sources for each link you used. If this is the traveler's own knowledge, set provenance to own_knowledge. If a friend recommended it, set provenance to friend_tip and friend_name. A place or a note is not saved without one of those.",
      inputSchema: {
        list_id: z.string(),
        google_place_id: z.string().optional(),
        name: z.string().optional(),
        address: z.string().optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        rating: z.number().optional(),
        user_ratings_total: z.number().int().optional(),
        price_level: priceLevelInput.optional().describe("1–4, or a Google price enum."),
        icon: z.string().optional().describe("Primary pin icon slug, such as wine-bar or mexican."),
        weekday_hours: z.array(z.string()).optional(),
        open_now: z.boolean().optional(),
        website: z.string().optional(),
        phone: z.string().optional(),
        google_maps_url: z.string().optional(),
        research_notes: z.string().optional().describe("Why this place fits the trip or guide. Start with 'For {name}:' when the pick is mainly for one member. Cite sources unless provenance is own_knowledge or a named friend_tip."),
        personal_notes: z.string().optional(),
        sources: z.array(sourceInput).optional().describe("Links this place came from. Required unless provenance is set."),
        provenance: provenanceInput.describe('own_knowledge or friend_tip. Required when sources is empty.'),
        friend_name: z.string().optional().describe("First name, required when provenance is friend_tip."),
        tags: z.array(z.string()).optional(),
        for_members: z.array(z.string()).optional().describe("Display names this place is mainly for. Stored as for-{name} tags."),
        primary_type: z.string().optional().describe("Google primary type, such as vegan_restaurant."),
        serves_vegetarian_food: z.boolean().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const sources = citedSources(input, [input.research_notes, input.personal_notes].filter(Boolean).join("\n"));
        const place = await addPlace(repo, userId, {
          listId: input.list_id,
          sources,
          googlePlaceId: input.google_place_id,
          name: input.name,
          address: input.address,
          lat: input.lat,
          lng: input.lng,
          rating: input.rating,
          userRatingsTotal: input.user_ratings_total,
          priceLevel: input.price_level,
          icon: input.icon,
          weekdayHours: input.weekday_hours,
          openNow: input.open_now,
          website: input.website,
          phone: input.phone,
          googleMapsUrl: input.google_maps_url,
          researchNotes: input.research_notes,
          personalNotes: input.personal_notes,
          tags: input.tags,
          forMembers: input.for_members,
          primaryType: input.primary_type,
          servesVegetarianFood: input.serves_vegetarian_food,
        });
        const list = await repo.getList(place.listId);
        await note("add_place", place.mapId, `Added ${place.name} to ${list?.name ?? "a list"}`, {
          place_id: place.id,
          list_id: place.listId,
        });
        return place;
      }),
  );

  server.registerTool(
    "backfill_dietary_signals",
    {
      title: "Backfill dietary signals",
      description:
        "Re-tag existing places from stored Google signals, type tags, and clear note phrases such as vegan options, vegan menu, or plant-based. A question like 'check which tacos are vegan' is not a confirmation. Does not call Google again and does not change an ai or user pin pie. Returns the places whose tags changed.",
      inputSchema: { map_id: z.string().describe("Via-MX map id.") },
    },
    async ({ map_id }) =>
      run(async () => {
        const places = await backfillDietarySignals(repo, userId, map_id);
        const map = await repo.getMapById(map_id);
        await note("backfill_dietary_signals", map_id, `Tagged dietary options on ${places.length} places`);
        return {
          updated: places.map((place) =>
            presentPlace(place, map ?? { centerLat: place.lat, centerLng: place.lng, countryCode: null }),
          ),
        };
      }),
  );

  server.registerTool(
    "bulk_add_places",
    {
      title: "Bulk add places",
      description:
        "Save up to 20 places. Each place needs a list_id, either a google_place_id or name, lat, and lng, and sources or a provenance of own_knowledge or friend_tip. Set icon, tags, and price_level on every place.",
      inputSchema: {
        places: z
          .array(
            z.object({
              list_id: z.string(),
              google_place_id: z.string().optional(),
              name: z.string().optional(),
              address: z.string().optional(),
              lat: z.number().optional(),
              lng: z.number().optional(),
              rating: z.number().optional(),
              user_ratings_total: z.number().int().optional(),
              price_level: priceLevelInput.nullable().optional(),
              weekday_hours: z.array(z.string()).optional(),
              open_now: z.boolean().optional(),
              website: z.string().optional(),
              phone: z.string().optional(),
              google_maps_url: z.string().optional(),
              research_notes: z.string().optional(),
              personal_notes: z.string().optional(),
              sources: z.array(sourceInput).optional(),
              provenance: provenanceInput,
              friend_name: z.string().optional(),
              icon: z.string().nullable().optional(),
              tags: z.array(z.string()).optional(),
              for_members: z.array(z.string()).optional(),
              primary_type: z.string().optional(),
              serves_vegetarian_food: z.boolean().optional(),
            }),
          )
          .min(1)
          .max(20),
      },
    },
    async (input) =>
      run(async () => {
        const places = await bulkAddPlaces(
          repo,
          userId,
          input.places.map((place) => ({
            listId: place.list_id,
            sources: citedSources(place, [place.research_notes, place.personal_notes].filter(Boolean).join("\n")),
            googlePlaceId: place.google_place_id,
            name: place.name,
            address: place.address,
            lat: place.lat,
            lng: place.lng,
            rating: place.rating,
            userRatingsTotal: place.user_ratings_total,
            priceLevel: place.price_level,
            weekdayHours: place.weekday_hours,
            openNow: place.open_now,
            website: place.website,
            phone: place.phone,
            googleMapsUrl: place.google_maps_url,
            researchNotes: place.research_notes,
            personalNotes: place.personal_notes,
            icon: place.icon,
            tags: place.tags,
            forMembers: place.for_members,
            primaryType: place.primary_type,
            servesVegetarianFood: place.serves_vegetarian_food,
          })),
        );
        const list = places[0] ? await repo.getList(places[0].listId) : null;
        const summary =
          places.length === 1
            ? `Added ${places[0]?.name ?? "a place"} to ${list?.name ?? "a list"}`
            : `Added ${places.length} places${list ? ` to ${list.name}` : ""}`;
        await note("bulk_add_places", places[0]?.mapId ?? null, summary, {
          place_ids: places.map((place) => place.id),
        });
        return places;
      }),
  );

  server.registerTool(
    "update_place",
    {
      title: "Update place",
      description: "Edit a saved place's list, name, notes, icon, tags, price level, or contact details. Notes, including research_notes, need sources or provenance own_knowledge or a named friend_tip.",
      inputSchema: {
        place_id: z.string(),
        list_id: z.string().optional(),
        name: z.string().optional(),
        address: z.string().nullable().optional(),
        research_notes: z.string().nullable().optional(),
        personal_notes: z.string().nullable().optional(),
        sources: z.array(sourceInput).optional(),
        provenance: provenanceInput,
        friend_name: z.string().optional(),
        tags: z.array(z.string()).optional(),
        for_members: z.array(z.string()).optional().describe("Display names this place is mainly for. Replaces any existing for- tags."),
        icon: z.string().nullable().optional().describe("Primary pin icon slug. Null clears it."),
        rating: z.number().nullable().optional(),
        user_ratings_total: z.number().int().nullable().optional(),
        price_level: priceLevelInput.nullable().optional(),
        weekday_hours: z.array(z.string()).optional(),
        website: z.string().nullable().optional(),
        phone: z.string().nullable().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const noteText = [input.research_notes, input.personal_notes].filter((value): value is string => typeof value === "string" && value.trim().length > 0).join("\n");
        const sources = noteText || input.sources?.length || input.provenance ? citedSources(input, noteText) : [];
        const place = await updatePlace(repo, userId, input.place_id, {
          listId: input.list_id,
          name: input.name,
          address: input.address,
          researchNotes: input.research_notes,
          personalNotes: input.personal_notes,
          tags: input.tags,
          forMembers: input.for_members,
          icon: input.icon,
          rating: input.rating,
          userRatingsTotal: input.user_ratings_total,
          priceLevel: input.price_level,
          weekdayHours: input.weekday_hours,
          website: input.website,
          phone: input.phone,
        });
        if (sources.length > 0) {
          await addPlaceSource(repo, userId, place.id, sources, noteText ? { kind: "research", body: noteText } : null);
        }
        await note("update_place", place.mapId, `Updated ${place.name}`, { place_id: place.id });
        const map = await repo.getMapById(place.mapId);
        const [placeSources, placeNotes] = await Promise.all([repo.sourcesForMap(place.mapId), repo.notesForMap(place.mapId)]);
        return presentPlace(place, map ?? { centerLat: place.lat, centerLng: place.lng, countryCode: null }, { sources: placeSources, notes: placeNotes });
      }),
  );

  server.registerTool(
    "set_place_composition",
    {
      title: "Set place composition",
      description:
        "Set the pin pie for a saved place. Pass 1–3 slices of {key, weight}. Keys are icon slugs. Weights are eighths from 1 to 8 and must add up to 8. This overrides the suggested mix and is marked source ai. Include a one-line rationale.",
      inputSchema: {
        place_id: z.string(),
        slices: z
          .array(z.object({ key: z.string(), weight: z.number().int().min(1).max(8) }))
          .min(1)
          .max(3),
        rationale: z.string().optional().describe("One line on why these slices."),
      },
    },
    async (input) =>
      run(async () => {
        const place = await setPlaceComposition(repo, userId, input.place_id, input.slices, input.rationale);
        const map = await repo.getMapById(place.mapId);
        await note("set_place_composition", place.mapId, input.rationale?.trim() || `Set the pin mix for ${place.name}`, {
          place_id: place.id,
          slices: input.slices,
        });
        return presentPlace(place, map ?? { centerLat: place.lat, centerLng: place.lng, countryCode: null });
      }),
  );

  server.registerTool(
    "delete_place",
    {
      title: "Delete place",
      description: "Remove a saved place and any itinerary stops that reference it.",
      inputSchema: { place_id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ place_id }) =>
      run(async () => {
        const place = await getOwnedPlace(repo, userId, place_id);
        await deleteOwnedPlace(repo, userId, place_id);
        await note("delete_place", place.mapId, `Removed ${place.name}`, { place_id });
        return { deleted: true, place_id };
      }),
  );

  server.registerTool(
    "mark_visited",
    {
      title: "Mark visited",
      description:
        "Toggle whether a saved place has been visited. Optionally set the visit date (YYYY-MM-DD), personal notes, and favorite flag. Omitting a field leaves it unchanged. Marking visited without a date uses today.",
      inputSchema: {
        place_id: z.string(),
        visited: z.boolean(),
        visited_on: z.string().nullable().optional(),
        personal_notes: z.string().nullable().optional(),
        is_favorite: z.boolean().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const place = await markVisited(repo, userId, {
          placeId: input.place_id,
          visited: input.visited,
          visitedOn: input.visited_on,
          personalNotes: input.personal_notes,
          isFavorite: input.is_favorite,
        });
        await note(
          "mark_visited",
          place.mapId,
          place.visited ? `Marked ${place.name} as visited` : `Cleared the visit on ${place.name}`,
          { place_id: place.id },
        );
        return place;
      }),
  );

  server.registerTool(
    "list_visited_places",
    {
      title: "List visited places",
      description: "List places marked visited, optionally limited to one map. Includes the list, map, visit date, favorite flag, and notes.",
      inputSchema: { map_id: z.string().optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ map_id }) => run(() => listVisitedPlaces(repo, userId, map_id)),
  );

  server.registerTool(
    "get_itinerary",
    {
      title: "Get itinerary",
      description: "Return the ordered days and stops for a trip map.",
      inputSchema: { map_id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ map_id }) => run(() => getItinerary(repo, userId, map_id)),
  );

  server.registerTool(
    "upsert_trip_day",
    {
      title: "Upsert trip day",
      description: "Create or update Day N on a trip map. Matching day_number updates the existing day.",
      inputSchema: {
        map_id: z.string(),
        day_number: z.number().int().min(1).max(60),
        date: z.string().nullable().optional().describe("YYYY-MM-DD."),
        title: z.string().nullable().optional(),
        notes: z.string().nullable().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const day = await upsertTripDay(repo, userId, {
          mapId: input.map_id,
          dayNumber: input.day_number,
          date: input.date,
          title: input.title,
          notes: input.notes,
        });
        await note("upsert_trip_day", day.mapId, `Saved day ${day.dayNumber}`, { day_id: day.id });
        return day;
      }),
  );

  server.registerTool(
    "add_itinerary_stop",
    {
      title: "Add itinerary stop",
      description: "Add a saved place to a trip day. Optional time_label is free text such as 09:30 or Morning. position is the zero-based index; omit it to append.",
      inputSchema: {
        day_id: z.string(),
        place_id: z.string(),
        time_label: z.string().optional(),
        notes: z.string().optional(),
        position: z.number().int().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const stop = await addItineraryStop(repo, userId, {
          dayId: input.day_id,
          placeId: input.place_id,
          timeLabel: input.time_label,
          notes: input.notes,
          position: input.position,
        });
        const [place, day] = await Promise.all([repo.getPlace(stop.placeId), repo.getDay(stop.dayId)]);
        await note(
          "add_itinerary_stop",
          day?.mapId ?? place?.mapId ?? null,
          `Added ${place?.name ?? "a place"} to day ${day?.dayNumber ?? ""}`.trim(),
          { stop_id: stop.id, place_id: stop.placeId },
        );
        return stop;
      }),
  );

  server.registerTool(
    "reorder_itinerary_stops",
    {
      title: "Reorder itinerary stops",
      description: "Set the order of every stop on a day. Pass each stop id once, in the new order.",
      inputSchema: {
        day_id: z.string(),
        ordered_stop_ids: z.array(z.string()),
      },
    },
    async (input) =>
      run(async () => {
        const day = await repo.getDay(input.day_id);
        await reorderItineraryStops(repo, userId, input.day_id, input.ordered_stop_ids);
        await note("reorder_itinerary_stops", day?.mapId ?? null, `Reordered stops on day ${day?.dayNumber ?? ""}`.trim(), {
          day_id: input.day_id,
        });
        return { day_id: input.day_id, ordered_stop_ids: input.ordered_stop_ids };
      }),
  );

  server.registerTool(
    "remove_itinerary_stop",
    {
      title: "Remove itinerary stop",
      description: "Remove one stop from a trip day. The saved place stays on its list.",
      inputSchema: { stop_id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ stop_id }) =>
      run(async () => {
        await removeItineraryStop(repo, userId, stop_id);
        return { deleted: true, stop_id };
      }),
  );

  server.registerTool(
    "generate_plan",
    {
      title: "Generate plan",
      description:
        "Build a rules-based proposal for a trip. Pass day_id to regenerate one day around its locked stops; omit it to regenerate the whole trip. Nothing is saved until accept_plan_proposal. There is no built-in model.",
      inputSchema: {
        map_id: z.string(),
        day_id: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { createGeneratedProposal } = await import("@/lib/plan/propose");
        const proposal = await createGeneratedProposal(repo, userId, input.map_id, { dayId: input.day_id ?? null });
        await note("generate_plan", input.map_id, "Prepared a plan proposal", { proposal_id: proposal.id });
        return proposal;
      }),
  );

  server.registerTool(
    "swap_stop_options",
    {
      title: "Swap stop options",
      description:
        "Offer 3 to 5 alternatives that fit the same slot, area, hours, and food needs. Saved places come first, then suggestions. The plan does not change until accept_plan_proposal with a choice index.",
      inputSchema: { map_id: z.string(), stop_id: z.string() },
    },
    async (input) =>
      run(async () => {
        const { createSwapProposal } = await import("@/lib/plan/propose");
        const proposal = await createSwapProposal(repo, userId, input.map_id, input.stop_id);
        await note("swap_stop_options", input.map_id, "Prepared swap options", { proposal_id: proposal.id, stop_id: input.stop_id });
        return proposal;
      }),
  );

  server.registerTool(
    "accept_plan_proposal",
    {
      title: "Accept plan proposal",
      description:
        "Apply a pending proposal. For a swap, pass choice as the alternative index from swap_stop_options. Generated suggestions are added to the map only at this step.",
      inputSchema: {
        map_id: z.string(),
        proposal_id: z.string(),
        choice: z.number().int().min(0).optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { acceptProposal } = await import("@/lib/plan/propose");
        await acceptProposal(repo, userId, input.map_id, input.proposal_id, input.choice);
        await note("accept_plan_proposal", input.map_id, "Accepted a plan proposal", { proposal_id: input.proposal_id });
        return { accepted: true, proposal_id: input.proposal_id };
      }),
  );

  server.registerTool(
    "discard_plan_proposal",
    {
      title: "Discard plan proposal",
      description: "Drop a pending proposal. The current plan stays as it is.",
      inputSchema: { map_id: z.string(), proposal_id: z.string() },
    },
    async (input) =>
      run(async () => {
        const { discardProposal } = await import("@/lib/plan/propose");
        await discardProposal(repo, userId, input.map_id, input.proposal_id);
        return { discarded: true, proposal_id: input.proposal_id };
      }),
  );

  server.registerTool(
    "add_place_source",
    {
      title: "Add place source",
      description: "Attach one or more sources to a saved place. Pass sources, or provenance own_knowledge, or provenance friend_tip with friend_name.",
      inputSchema: {
        place_id: z.string(),
        sources: z.array(sourceInput).optional(),
        provenance: provenanceInput,
        friend_name: z.string().optional(),
        note: z.string().optional().describe("Optional note saved with these sources."),
      },
    },
    async (input) =>
      run(async () => {
        const sources = citedSources(input, input.note);
        const place = await addPlaceSource(repo, userId, input.place_id, sources, input.note ? { kind: "personal", body: input.note } : null);
        await note("add_place_source", place.mapId, `Added a source for ${place.name}`, { place_id: place.id });
        return { place_id: place.id, sources };
      }),
  );

  server.registerTool(
    "list_place_sources",
    {
      title: "List place sources",
      description: "List the sources and notes recorded for one saved place.",
      inputSchema: { place_id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ place_id }) =>
      run(async () => {
        const place = await getOwnedPlace(repo, userId, place_id);
        const [sources, notes, links, verdicts] = await Promise.all([
          repo.sourcesForMap(place.mapId),
          repo.notesForMap(place.mapId),
          repo.noteLinksForMap(place.mapId),
          repo.verdictsForMap(place.mapId),
        ]);
        const placeSources = sources.filter((source) => source.placeId === place.id);
        const current = new Map<string, (typeof verdicts)[number]>();
        for (const verdict of [...verdicts].sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))) {
          if (verdict.placeId === place.id && !current.has(verdict.sourceId)) current.set(verdict.sourceId, verdict);
        }
        return {
          place_id: place.id,
          sources: placeSources.map((source) => ({
            ...source,
            current_verdict: current.get(source.id) ?? null,
          })),
          notes: notes.filter((item) => item.placeId === place.id),
          note_links: links,
        };
      }),
  );

  server.registerTool(
    "add_place_note",
    {
      title: "Add place note",
      description: "Add a research or personal note. Cite sources, or set provenance to own_knowledge, or friend_tip with friend_name. A note is not saved without one of those.",
      inputSchema: {
        place_id: z.string(),
        body: z.string(),
        kind: z.enum(["research", "personal"]).optional(),
        sources: z.array(sourceInput).optional(),
        provenance: provenanceInput,
        friend_name: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const sources = citedSources(input, input.body);
        const place = await addPlaceSource(
          repo,
          userId,
          input.place_id,
          sources,
          { kind: input.kind ?? "personal", body: input.body },
        );
        await note("add_place_note", place.mapId, `Added a note on ${place.name}`, { place_id: place.id });
        return { place_id: place.id };
      }),
  );

  server.registerTool(
    "import_link",
    {
      title: "Import a link",
      description:
        "Read public metadata for an Instagram, TikTok, YouTube, or article link and suggest Google place matches. Without place_id or google_place_id, nothing is saved. With a place id, or a google_place_id that already exists on the map, the link is added as a source instead of a duplicate place.",
      inputSchema: {
        map_id: z.string(),
        url: z.string(),
        place_id: z.string().optional(),
        google_place_id: z.string().optional(),
        list_id: z.string().optional().describe("Required only when saving a new place from a chosen Google match."),
        note: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const preview = await previewImportedLink(input.url);
        if (!input.place_id && !input.google_place_id) {
          return {
            saved: false,
            preview: preview.preview,
            query: preview.query,
            matches: preview.results.map(presentSearch),
          };
        }
        const match = input.google_place_id
          ? preview.results.find((result) => result.googlePlaceId === input.google_place_id) ?? null
          : null;
        const saved = await saveImportedLink(repo, userId, {
          mapId: input.map_id,
          source: {
            type: preview.preview.type,
            url: preview.preview.finalUrl,
            title: preview.preview.title,
            snippet: preview.preview.snippet,
            authorName: preview.preview.authorName,
            addedVia: "mcp",
          },
          placeId: input.place_id,
          googlePlaceId: input.google_place_id,
          name: match?.name,
          listId: input.list_id,
          lat: match?.lat,
          lng: match?.lng,
          address: match?.address,
          note: input.note ?? preview.preview.snippet,
        });
        await note("import_link", input.map_id, `Imported a link for ${saved.place.name}`, { place_id: saved.place.id });
        return { saved: true, added_source: saved.addedSource, place_id: saved.place.id };
      }),
  );

  server.registerTool(
    "get_day_route_url",
    {
      title: "Get day route URL",
      description:
        "Build a Google Maps directions URL for a day's stops in order. Uses the first stop as origin, the last as destination, and up to nine waypoints in between.",
      inputSchema: {
        day_id: z.string(),
        travel_mode: z.enum(["walking", "driving", "transit"]).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) =>
      run(() => getDayRouteUrl(repo, userId, input.day_id, (input.travel_mode ?? "walking") as TravelMode)),
  );

  const verdictEvidence = z.enum([
    "caption",
    "transcript",
    "article_text",
    "google_reviews",
    "saved_snippet",
    "pasted_text",
    "none",
  ]);

  server.registerTool(
    "add_source_verdict",
    {
      title: "Add source verdict",
      description:
        "Save a short structured verdict for a place_sources row after you have read the post, article, or Google reviews. Store your own 1–2 line summary (not the full caption or review text). Editors on a shared map can use this.",
      inputSchema: {
        source_id: z.string().describe("A place_sources.id from list_place_sources or list_sources_needing_review."),
        sentiment: z.enum(["positive", "mixed", "neutral", "negative"]),
        summary: z.string().min(1).max(240).describe("1–2 lines in your own words."),
        highlights: z.array(z.string().max(60)).max(5).optional(),
        warnings: z.array(z.string().max(60)).max(5).optional().describe("e.g. cash only, long queue"),
        confidence: z.enum(["high", "medium", "low"]),
        evidence: z.array(verdictEvidence).optional(),
        status: z.enum(["reviewed", "unreadable"]).optional(),
        google_rating: z.number().min(1).max(5).optional(),
        google_review_count: z.number().int().min(0).optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { addSourceVerdict } = await import("@/lib/verdicts/service");
        const result = await addSourceVerdict(
          repo,
          userId,
          {
            sourceId: input.source_id,
            sentiment: input.sentiment,
            summary: input.summary,
            highlights: input.highlights,
            warnings: input.warnings,
            confidence: input.confidence,
            evidence: input.evidence,
            status: input.status,
            googleRating: input.google_rating,
            googleReviewCount: input.google_review_count,
          },
          provider,
        );
        await note("add_source_verdict", result.verdict.mapId, `Saved a verdict for a source`, {
          source_id: input.source_id,
          place_id: result.verdict.placeId,
        });
        return {
          verdict: result.verdict,
          badge: result.badge,
          verdict_score: result.verdictScore,
        };
      }),
  );

  server.registerTool(
    "list_sources_needing_review",
    {
      title: "List sources needing review",
      description:
        "Queue of saved sources missing a verdict, or with a stale verdict (default older than 90 days). Work through this list: read each URL (or call get_place_reviews for Google), then add_source_verdict.",
      inputSchema: {
        map_id: z.string(),
        place_id: z.string().optional(),
        include: z.enum(["missing", "stale", "all"]).optional(),
        stale_days: z.number().int().min(1).max(365).optional(),
        limit: z.number().int().min(1).max(100).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) =>
      run(async () => {
        const { listSourcesNeedingReview } = await import("@/lib/verdicts/service");
        const rows = await listSourcesNeedingReview(repo, input.map_id, {
          placeId: input.place_id,
          include: input.include,
          staleDays: input.stale_days,
          limit: input.limit,
        });
        return {
          sources: rows.map((row) => ({
            source_id: row.source.id,
            place_id: row.source.placeId,
            place_name: row.placeName,
            source_type: row.source.sourceType,
            url: row.source.url,
            title: row.source.title,
            snippet: row.source.snippet,
            author: row.source.authorHandle ?? row.source.authorName,
            captured_at: row.source.capturedAt,
            rating: row.source.sourceType === "google" ? row.rating : null,
            user_ratings_total: row.source.sourceType === "google" ? row.userRatingsTotal : null,
            current_verdict: row.currentVerdict,
            age_days: row.ageDays,
          })),
        };
      }),
  );

  server.registerTool(
    "get_place_reviews",
    {
      title: "Get place reviews",
      description:
        "Read-only. Fetches up to 5 live Google reviews for a saved place (rating, text, relative time, author). Nothing is stored. Read them, then call add_source_verdict on the place's google source.",
      inputSchema: { place_id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ place_id }) =>
      run(async () => {
        const place = await getOwnedPlace(repo, userId, place_id);
        if (!place.googlePlaceId) throw new Error("That place has no Google place id.");
        const { fetchPlaceReviews } = await import("@/lib/google/reviews");
        const reviews = await fetchPlaceReviews(place.googlePlaceId);
        if (!reviews) throw new Error("No Google reviews available for that place.");
        const sources = await repo.sourcesForMap(place.mapId);
        const googleSource = sources.find((source) => source.placeId === place.id && source.sourceType === "google");
        return { ...reviews, google_source_id: googleSource?.id ?? null, place_id: place.id };
      }),
  );

  const discoveryGuide =
    "Phase A AI-search discovery: use your own web search to find TikTok, Instagram, YouTube, Google, blog and Reddit mentions for the area. For each find, match it to a Google Place (place_id via search_places), then call add_discovery_mention with the post URL, platform, creator handle, creator_followers, views/likes/comments when visible, and a short summary of what the creator says. Candidates stay suggested until decide_discovery_candidates accepts them.";

  server.registerTool(
    "start_area_discovery",
    {
      title: "Start area discovery",
      description: `Start a discovery run for a map and area. ${discoveryGuide} Returns a run id. Spend stops at budget_usd (default $10). ScrapeCreators (Phase B) stays off unless SCRAPECREATORS_API_KEY is set, and still makes no paid calls in this build.`,
      inputSchema: {
        map_id: z.string(),
        area_query: z.string().min(1).max(160).describe("e.g. Roma Norte, Mexico City"),
        area_lat: z.number().optional(),
        area_lng: z.number().optional(),
        radius_m: z.number().int().min(100).max(50000).optional(),
        categories: z.array(z.string()).optional().describe("e.g. tacos, coffee, bars"),
        providers: z.array(z.string()).optional(),
        max_candidates: z.number().int().min(1).max(1000).optional(),
        budget_usd: z.number().min(0).optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { startAreaDiscovery } = await import("@/lib/discovery/service");
        const run = await startAreaDiscovery(repo, userId, {
          mapId: input.map_id,
          areaQuery: input.area_query,
          areaLat: input.area_lat,
          areaLng: input.area_lng,
          radiusM: input.radius_m,
          categories: input.categories,
          providers: input.providers,
          maxCandidates: input.max_candidates,
          budgetUsd: input.budget_usd,
        });
        await note("start_area_discovery", input.map_id, `Started discovery for ${input.area_query}`, { run_id: run.id });
        return { run, how_to: discoveryGuide };
      }),
  );

  server.registerTool(
    "get_discovery_run",
    {
      title: "Get discovery run",
      description: "Read-only. Status, counts per provider, spend, and errors for a discovery run.",
      inputSchema: { run_id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ run_id }) =>
      run(async () => {
        const discoveryRun = await repo.getDiscoveryRun(run_id);
        if (!discoveryRun) throw new Error("Discovery run not found.");
        const [candidates, mentions] = await Promise.all([
          repo.discoveryCandidatesForRun(run_id),
          repo.discoveryMentionsForRun(run_id),
        ]);
        return {
          run: discoveryRun,
          candidate_count: candidates.length,
          mention_count: mentions.length,
          by_status: Object.fromEntries(
            ["suggested", "accepted", "dismissed", "duplicate", "unmatched"].map((status) => [
              status,
              candidates.filter((item) => item.status === status).length,
            ]),
          ),
        };
      }),
  );

  server.registerTool(
    "list_discovery_candidates",
    {
      title: "List discovery candidates",
      description:
        "Read-only. Candidates with Google rating and review count, mention count, platforms found on, match confidence, and the posts behind each.",
      inputSchema: {
        run_id: z.string(),
        status: z.enum(["suggested", "accepted", "dismissed", "duplicate", "unmatched"]).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async (input) =>
      run(async () => {
        const candidates = await repo.discoveryCandidatesForRun(input.run_id);
        const mentions = await repo.discoveryMentionsForRun(input.run_id);
        const filtered = input.status ? candidates.filter((item) => item.status === input.status) : candidates;
        return {
          candidates: filtered.map((candidate) => ({
            ...candidate,
            mentions: mentions.filter((mention) => mention.candidateId === candidate.id),
          })),
        };
      }),
  );

  server.registerTool(
    "decide_discovery_candidates",
    {
      title: "Decide discovery candidates",
      description:
        "Accept or dismiss candidates. Accepting saves the place (if needed) and its posts as place_sources with engagement. Suggestions only — nothing is added until you accept.",
      inputSchema: {
        run_id: z.string(),
        accept_ids: z.array(z.string()).optional(),
        dismiss_ids: z.array(z.string()).optional(),
        list_id: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { decideDiscoveryCandidates } = await import("@/lib/discovery/service");
        const result = await decideDiscoveryCandidates(repo, userId, {
          runId: input.run_id,
          acceptIds: input.accept_ids,
          dismissIds: input.dismiss_ids,
          listId: input.list_id,
        });
        const runRow = await repo.getDiscoveryRun(input.run_id);
        await note("decide_discovery_candidates", runRow?.mapId ?? null, `Accepted ${result.accepted.length}, dismissed ${result.dismissed.length}`, {
          run_id: input.run_id,
        });
        return result;
      }),
  );

  server.registerTool(
    "add_discovery_mention",
    {
      title: "Add discovery mention",
      description: `Record a post or review you found with your own web search. ${discoveryGuide} Prefer matching google_place_id via search_places first.`,
      inputSchema: {
        run_id: z.string(),
        url: z.string().url(),
        platform: z.enum(["tiktok", "instagram", "youtube", "google", "blog", "reddit"]),
        author_handle: z.string().optional(),
        caption: z.string().max(500).optional(),
        summary: z.string().max(240).optional().describe("Short verdict of what the creator says about the place."),
        location_tag: z.string().optional(),
        views: z.number().int().min(0).optional(),
        likes: z.number().int().min(0).optional(),
        comments: z.number().int().min(0).optional(),
        shares: z.number().int().min(0).optional(),
        followers: z.number().int().min(0).optional(),
        creator_followers: z.number().int().min(0).optional(),
        google_place_id: z.string().optional(),
        place_name: z.string().optional(),
        address: z.string().optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        rating: z.number().optional(),
        user_ratings_total: z.number().int().optional(),
        match_confidence: z.enum(["high", "medium", "low"]).optional(),
        candidate_id: z.string().optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { addDiscoveryMention } = await import("@/lib/discovery/service");
        const result = await addDiscoveryMention(repo, userId, {
          runId: input.run_id,
          url: input.url,
          platform: input.platform,
          authorHandle: input.author_handle,
          caption: input.caption,
          summary: input.summary,
          locationTag: input.location_tag,
          views: input.views,
          likes: input.likes,
          comments: input.comments,
          shares: input.shares,
          followers: input.followers,
          creatorFollowers: input.creator_followers,
          googlePlaceId: input.google_place_id,
          placeName: input.place_name,
          address: input.address,
          lat: input.lat,
          lng: input.lng,
          rating: input.rating,
          userRatingsTotal: input.user_ratings_total,
          matchConfidence: input.match_confidence,
          candidateId: input.candidate_id,
        });
        const runRow = await repo.getDiscoveryRun(input.run_id);
        await note("add_discovery_mention", runRow?.mapId ?? null, `Recorded a ${input.platform} mention`, {
          run_id: input.run_id,
          candidate_id: result.candidate?.id ?? null,
        });
        return result;
      }),
  );

  server.registerTool(
    "refresh_source_metrics",
    {
      title: "Refresh source metrics",
      description:
        "Updates views, likes, comments and shares on saved social sources when a Phase B provider is enabled. With no SCRAPECREATORS_API_KEY this returns a no-op note (no paid calls).",
      inputSchema: {
        map_id: z.string(),
        source_ids: z.array(z.string()).optional(),
      },
    },
    async (input) =>
      run(async () => {
        const { refreshSourceMetrics } = await import("@/lib/discovery/service");
        const result = await refreshSourceMetrics(repo, input.map_id, input.source_ids);
        await note("refresh_source_metrics", input.map_id, result.note);
        return result;
      }),
  );
}
