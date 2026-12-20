import type { MapFilters } from "../domain/filters";
import type { ClientMap, PreferredAi } from "../domain/types";
import { priceMarks, tagLabel } from "../places/taxonomy";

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

export const PREFERRED_AIS: PreferredAi[] = ["claude", "chatgpt", "grok"];

const CLOSER = "Read get_ai_guide and get_user_profile first, then search_places before you pin anything.";

export function isPreferredAi(value: string): value is PreferredAi {
  return value === "claude" || value === "chatgpt" || value === "grok";
}

/**
 * Prefill a new chat. ChatGPT `/?q=` is observed to open the mobile app via
 * Universal / App Links when installed (not an official OpenAI API).
 */
export function prefilledChatUrl(provider: PreferredAi, prompt: string): string {
  const q = encodeURIComponent(prompt);
  if (provider === "claude") return `https://claude.ai/new?q=${q}`;
  if (provider === "chatgpt") return `https://chatgpt.com/?q=${q}`;
  return `https://grok.com/?q=${q}`;
}

export function quickAsks(map: ClientMap): { label: string; prompt: string }[] {
  const name = map.title.trim() || "this map";
  const place = map.destination?.trim() || name;
  const opener = `Using my Via-MX map "${name}"`;
  if (map.kind === "trip") {
    const stay = map.tripBrief.stayName?.trim();
    return [
      {
        label: "Top restaurants",
        prompt: `${opener}, suggest top restaurants in ${place} that match my Taste Profile and pin them to a Food list.\n${CLOSER}`,
      },
      {
        label: "Build itinerary",
        prompt: `${opener}, build a day-by-day itinerary for ${place} with trip days and stops that fit my Taste Profile.\n${CLOSER}`,
      },
      {
        label: "Local bars",
        prompt: `${opener}, suggest local bars in ${place} that match my Taste Profile and pin them to a Bars list.\n${CLOSER}`,
      },
      {
        label: "Near my stay",
        prompt: stay
          ? `${opener}, suggest walkable spots near ${stay} and pin them on this map.\n${CLOSER}`
          : `${opener}, suggest walkable spots near where I am staying and pin them on this map.\n${CLOSER}`,
      },
    ];
  }
  return [
    {
      label: "Hidden gems",
      prompt: `${opener}, suggest 6 hidden-gem spots in ${place} that match my Taste Profile and pin them on this map.\n${CLOSER}`,
    },
    {
      label: "Dinner spots",
      prompt: `${opener}, suggest 6 hidden-gem dinner spots that match my Taste Profile and pin them to a Dinner list.\n${CLOSER}`,
    },
    {
      label: "Coffee & bakeries",
      prompt: `${opener}, suggest coffee shops and bakeries in ${place} that match my Taste Profile and pin them to a Coffee list.\n${CLOSER}`,
    },
    {
      label: "Weekend ideas",
      prompt: `${opener}, suggest a relaxed weekend of spots in ${place} that match my Taste Profile and pin them on this map.\n${CLOSER}`,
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

/** Local influencer / social recommendations for the map destination (real map + MCP sources). */
export function localInfluencersAsk(map: ClientMap): { label: string; prompt: string } {
  const name = map.title.trim() || "this map";
  const place = map.destination?.trim() || name;
  return {
    label: "Local influencers",
    prompt: [
      `Using my Via-MX map "${name}" in ${place}, find places to eat and drink that local influencers and creators recommend on TikTok, Instagram, YouTube, X, and Reddit.`,
      "Search only real social posts and videos you can open — not listicles, blogs, or map aggregators.",
      "For each place you pin through the Via-MX MCP connection, include sources: platform, post URL, creator handle, and a short note on what they recommend.",
      "Only pin places backed by a social source you actually found; skip anything without a cited post.",
      "Read get_ai_guide and get_user_profile first, then search_places where helpful before you pin anything.",
    ].join("\n"),
  };
}

export function viaMxBuiltInSearches(map: ClientMap): { label: string; prompt: string }[] {
  return [localInfluencersAsk(map), ...quickAsks(map)];
}

export function customAsk(map: ClientMap, text: string): string {
  const request = text.trim().replace(/\s+/g, " ");
  const name = map.title.trim() || "this map";
  if (/^using my via-mx map/i.test(request)) return `${request}\n${CLOSER}`;
  const sentence = /^[a-z]/.test(request) ? request : request.charAt(0).toLowerCase() + request.slice(1);
  return `Using my Via-MX map "${name}", ${sentence}\n${CLOSER}`;
}
