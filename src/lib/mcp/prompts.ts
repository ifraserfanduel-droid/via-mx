import "server-only";

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as z from "zod/v4";

import { GROUP_RULE, VEGAN_RULE } from "@/lib/ai/planning-rules";

function message(text: string) {
  return { messages: [{ role: "user" as const, content: { type: "text" as const, text } }] };
}

function filled(value: string | undefined, fallback: string) {
  const text = value?.trim();
  return text && text.length > 0 ? text : fallback;
}

export function registerViaMxPrompts(server: McpServer) {
  server.registerPrompt(
    "plan_trip",
    {
      title: "Plan a trip",
      description: "Create a Via-MX trip map, icon lists, Google-verified places, and a day-by-day itinerary.",
      argsSchema: {
        destination: z.string().describe("City or region to visit."),
        days: z.string().optional().describe("Number of days, if the traveler named one."),
        vibe: z.string().optional().describe("Style of the trip, such as food and mezcal."),
      },
    },
    async ({ destination, days, vibe }) =>
      message(`Plan a Via-MX trip to ${filled(destination, "the destination the traveler named")}.
Days: ${filled(days, "choose a sensible length and say what you assumed")}.
Vibe: ${filled(vibe, "match whatever the traveler emphasized")}.

Call get_user_profile first. ${GROUP_RULE} ${VEGAN_RULE} Tailor shared meals to the hard dietary list and each person's dealbreakers.
Call list_maps and read trip_brief. Reuse a map for this destination if one exists. Otherwise create_map with kind trip.
If trip_brief includes a stay name or stay coordinates, keep many stops walkable from that hotel and still include the wider must-dos.
Create separate lists such as Food (tacos), Bars (cocktail-bar), Coffee (coffee), Activities (beach), and Stay (hotel). Skip a list that does not fit the vibe. Pass the icon id as emoji.
For every place, call search_places first and add_place with the Google place id, coordinates, address, rating, hours, a personal note (why it fits, what to order, booking tip), and tags.
Build one trip day per day with upsert_trip_day. add_itinerary_stop in geographic and chronological order.
Finish by sharing https://via-mx.vercel.app/ and, if the traveler wants it public, set_map_sharing and the /m/{slug} link.`),
  );

  server.registerPrompt(
    "build_city_guide",
    {
      title: "Build a city guide",
      description: "Build a shareable hometown or city guide with icon lists and visited spots.",
      argsSchema: {
        city: z.string().describe("City the guide is about."),
        favorites: z.string().optional().describe("Places the traveler already loves."),
      },
    },
    async ({ city, favorites }) =>
      message(`Build a Via-MX hometown guide for ${filled(city, "the city the traveler named")}.
Favorites to include: ${filled(favorites, "none named yet")}.

Call get_user_profile first. ${GROUP_RULE} ${VEGAN_RULE} Shape the guide around their home city and the places they already love.
Call list_maps first. Reuse the city guide if it exists, or create_map with kind hometown.
Use icon lists such as Food (tacos), Bars (cocktail-bar), Coffee (coffee), Activities (beach), and Stay (hotel).
search_places before every add_place. Save research notes and tags.
For each favorite the traveler has already been to, mark_visited with their notes.
Offer to set_map_sharing and send https://via-mx.vercel.app/m/{slug} when they want it public.`),
  );

  server.registerPrompt(
    "add_places_from_notes",
    {
      title: "Add places from notes",
      description: "Turn pasted recommendations into verified places on the right Via-MX lists.",
      argsSchema: {
        map_name: z.string().describe("Map title or destination to add the places to."),
        notes: z.string().describe("Pasted notes or recommendations."),
      },
    },
    async ({ map_name, notes }) =>
      message(`Add places from these notes to the Via-MX map "${filled(map_name, "the map the traveler named")}".

Notes:
${filled(notes, "(no notes pasted)")}

Call list_maps and open the matching map with get_map. ${GROUP_RULE} ${VEGAN_RULE} Do not create a second map unless nothing matches.
Extract each place. search_places to confirm the Google place id, coordinates, address, rating, and hours before add_place.
Put each place on the closest list (Food, Bars, Coffee, Activities, Stay), creating the list only when it is missing. Use an icon id such as tacos, cocktail-bar, coffee, beach, or hotel.
Carry useful tips from the notes into personal notes and tags. Skip anything you cannot verify.`),
  );

  server.registerPrompt(
    "log_visited",
    {
      title: "Log visited places",
      description: "Mark places the traveler visited, with ratings and notes.",
      argsSchema: {
        map_name: z.string().describe("Map title or destination."),
        places: z.string().describe("Places they visited, with any ratings or notes."),
      },
    },
    async ({ map_name, places }) =>
      message(`The traveler visited places on the Via-MX map "${filled(map_name, "the map they named")}".

What they told you:
${filled(places, "(no places named)")}

Call list_maps and get_map. For each place, search_places if it is not already saved, add_place onto the right icon list, then mark_visited with the date, their notes, and favorite when they rated it highly.
Do not mark a place visited if you are not sure it is the one they meant.`),
  );
}
