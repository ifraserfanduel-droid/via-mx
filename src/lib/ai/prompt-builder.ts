import type { ClientMap, UserProfile } from "../domain/types";
import { joinList } from "../profile/model";

export const MCP_URL = "https://via-mx.vercel.app/api/mcp";

export function buildViaMxPrompt({
  profile,
  map,
  mcpUrl = MCP_URL,
}: {
  profile: UserProfile;
  map: ClientMap | null;
  mcpUrl?: string;
}): string {
  const taste = profile.tasteProfile;
  const brief = map?.tripBrief ?? {};
  const dietary = brief.dietaryOverride?.length ? brief.dietaryOverride : taste.dietary;
  const budget = brief.budget || taste.budget;
  const pace = brief.pace || taste.pace;
  const lines = [
    "You are helping me with Via-MX, my personal map of places, lists, and trips. There is no chat inside Via-MX. You are the assistant.",
    `The Via-MX MCP server is ${mcpUrl}. If it is not connected yet, add that URL as a remote MCP connector and sign in with my Via-MX account. Do not ask me for an API key.`,
    "",
    "How to work with this map:",
    "- Call get_user_profile first and use the taste profile below. Then call list_maps and get_map so you see what is already saved. Do not create a duplicate map.",
    "- Call search_places before every add_place. Use the real Google place id, coordinates, address, rating, and hours. Never invent a place id or a coordinate.",
    "- Group places into emoji lists such as 🍽️ Food, 🍸 Bars, ☕ Coffee, 🏖️ Activities, and 🏨 Stay. Do not put everything in one generic list.",
    "- On a trip, mix walkable places near where I am staying with the wider must-dos across the destination. Build trip_days and itinerary_stops in an order that makes geographic and chronological sense.",
    "- Follow my dietary requirements, budget, pace, and dealbreakers. On every pin, write a personal note: what to order, a booking tip, and why it fits.",
    "- When I say I visited a place, call mark_visited with my notes and rating.",
    "",
    "My taste profile:",
    `- Home city: ${profile.homeCity || "Not set"}`,
    `- Dietary: ${joinList(dietary)}`,
    `- Food: ${joinList(taste.foodVibe)}`,
    `- Drink: ${joinList(taste.drinkVibe)}`,
    `- Budget: ${budget || "Not set"}`,
    `- Pace: ${pace || "Not set"}`,
    `- Usual company: ${joinList(taste.companions)}`,
    `- Dealbreakers: ${taste.dealbreakers || "None named"}`,
    `- Notes: ${taste.notes || "None"}`,
  ];

  if (!map) {
    lines.push("", "No map is open yet. Ask which city or trip I want, then list_maps before you create one.");
    return lines.join("\n");
  }

  lines.push(
    "",
    "The map I want you to work on:",
    `- Title: ${map.title}`,
    `- Kind: ${map.kind === "hometown" ? "Local city guide" : "Trip"}`,
    `- Destination: ${map.destination || map.title}`,
    `- Dates: ${map.startDate || "open"} to ${map.endDate || "open"}`,
    `- Slug: ${map.slug}`,
  );

  if (map.kind === "trip") {
    const stay = [brief.stayName, brief.stayArea].filter(Boolean).join(", ");
    lines.push(
      `- Where I am staying: ${stay || "Not set"}`,
      brief.stayLat != null && brief.stayLng != null
        ? `- Stay coordinates: ${brief.stayLat}, ${brief.stayLng}. Prefer places that are easy from here, and still include the important stops farther out.`
        : "- Stay coordinates: not saved. Ask me where I am staying if the trip needs a base.",
      `- Who is going: ${brief.travelParty || "Not set"}`,
      `- Trip vibe: ${joinList(brief.tripVibe)}`,
      `- Must-dos and requests: ${brief.mustDos || "None named"}`,
      `- Extra notes for this trip: ${brief.extraNotes || "None"}`,
    );
  } else {
    lines.push("- This is my local guide. Mark places I already love as visited, and keep new ideas in the right emoji list.");
  }

  lines.push("", "Start by calling get_user_profile, list_maps, and get_map for this map. Then add places that fit.");
  return lines.join("\n");
}
