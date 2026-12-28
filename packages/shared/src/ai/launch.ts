import type { MapFilters } from "../domain/filters";
import type { ClientMap, PreferredAi } from "../domain/types";
import { priceMarks, tagLabel } from "../places/taxonomy";
import {
  buildCustomSourceGuidedAsk,
  buildSourceGuidedAsk,
  primaryIntentSearches,
} from "./source-guided-ask";
import { viaMxAsk } from "./via-mx-ask";

export type { PreferredAi };

export interface AiEventJson {
  id: string;
  map_id: string | null;
  kind: "prompt_launched" | "mcp_action";
  provider: string;
  summary: string;
  prompt_text: string | null;
  tool_name: string | null;
  created_at: string;
}

/**
 * The assistants people can choose. Gemini is left out because it only lets US accounts connect Via-MX, on its
 * website, and without that it cannot see or change a map. To bring it back, add it here, to PLATFORM_ORDER and
 * guessPlatform (src/lib/ai/platforms.ts), and to the web logos.
 */
export const PREFERRED_AIS: readonly PreferredAi[] = ["claude", "chatgpt", "grok"];

export function isOfferedAi(value: unknown): value is PreferredAi {
  return PREFERRED_AIS.some((provider) => provider === value);
}

/** Any assistant the server accepts. Includes Gemini, which app versions already installed still send. */

export function isPreferredAi(value: string): value is PreferredAi {
  return value === "claude" || value === "chatgpt" || value === "grok" || value === "gemini";
}

/**
 * Prefill a new chat. ChatGPT `/?q=` is observed to open the mobile app via
 * Universal / App Links when installed (not an official OpenAI API).
 */
export function prefilledChatUrl(provider: PreferredAi, prompt: string): string {
  const q = encodeURIComponent(prompt);
  if (provider === "claude") return `https://claude.ai/new?q=${q}`;
  if (provider === "chatgpt") return `https://chatgpt.com/?q=${q}`;
  if (provider === "gemini") return `https://gemini.google.com/app?q=${q}`;
  return `https://grok.com/?q=${q}`;
}

/** Opening text for a free question, so the assistant knows to use the Via-MX connector. */
export function connectorStarter(map: ClientMap): string {
  return `${viaMxAsk(map, "if I have not added a question, ask me what I would like to know.")} `;
}

/** A complete first question, offered as soon as an assistant is connected. It only reads the map. */
export function firstQuestion(map: ClientMap): string {
  return viaMxAsk(
    map,
    "tell me what is already on the map and suggest three places I would like that are not on it yet. Do not add anything until I say so.",
  );
}

/** Trip / city shortcuts that sit beside the Eat, Drink and similar searches. */
export function quickAsks(map: ClientMap): { label: string; prompt: string }[] {
  const place = map.destination?.trim() || map.title.trim() || "this map";
  if (map.kind === "trip") {
    const stay = map.tripBrief.stayName?.trim();
    return [
      {
        label: "Build itinerary",
        prompt: viaMxAsk(map, `build a day-by-day itinerary for ${place}.`),
      },
      {
        label: "Local bars",
        prompt: viaMxAsk(map, `find local bars in ${place} and add them to a Bars list.`),
      },
      {
        label: "Near my stay",
        prompt: viaMxAsk(map, `find walkable spots near ${stay || "where I am staying"} and add them to the map.`),
      },
    ];
  }
  return [
    {
      label: "Coffee & bakeries",
      prompt: buildSourceGuidedAsk(map, "coffee"),
    },
    {
      label: "Weekend ideas",
      prompt: viaMxAsk(map, `find spots for a relaxed weekend in ${place} and add them to the map.`),
    },
  ];
}

export function describeFilters(filters: Pick<MapFilters, "tags" | "price" | "visit" | "query">): string[] {
  const labels = filters.tags.map((tag) => tagLabel(tag));
  const price = priceMarks(filters.price);
  if (price) labels.push(price);
  if (filters.visit === "unvisited") labels.push("Unvisited");
  if (filters.visit === "visited") labels.push("Visited");
  const query = filters.query.trim();
  if (query) labels.push(query);
  return labels;
}

export function playbookPrompt(input: {
  slug: string;
  mapName: string;
  cuisineLabel?: string | null;
  cuisine?: string | null;
  filterLabels?: string[];
  filters?: string[];
  priceLevel?: number | null;
}): string {
  const name = input.mapName.trim() || "this map";
  const cuisineBit = input.cuisineLabel ? ` (${input.cuisineLabel})` : "";
  const bits = [...(input.filterLabels ?? [])];
  const price = input.priceLevel ? priceMarks(input.priceLevel) : null;
  if (price && !bits.includes(price)) bits.push(price);
  const filterBit = bits.length ? ` for filters: ${bits.join(", ")}` : "";
  const args: string[] = [];
  if (input.cuisine) args.push(`cuisine: "${input.cuisine}"`);
  if (input.filters?.length) args.push(`filters: [${input.filters.map((tag) => `"${tag}"`).join(", ")}]`);
  if (input.priceLevel) args.push(`price_level: ${input.priceLevel}`);
  const call = args.length ? `get_playbook("${input.slug}", { ${args.join(", ")} })` : `get_playbook("${input.slug}")`;
  return `Run the Via-MX "${input.slug}" playbook${cuisineBit} on my map "${name}"${filterBit}. Call ${call} first.`;
}

export function localInfluencersAsk(map: ClientMap): { label: string; prompt: string } {
  return {
    label: "Local influencers",
    prompt: buildSourceGuidedAsk(map, "local-influencers"),
  };
}

/** Hub intent tiles (Eat, Drink, …) plus useful shortcuts. */
export function viaMxBuiltInSearches(map: ClientMap): { label: string; prompt: string }[] {
  return [...primaryIntentSearches(map), ...quickAsks(map)];
}

export function customAsk(map: ClientMap, text: string): string {
  return buildCustomSourceGuidedAsk(map, text);
}

export { buildSourceGuidedAsk, primaryIntentSearches } from "./source-guided-ask";