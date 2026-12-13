import type { ClientMap, PreferredAi } from "../domain/types";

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

export function customAsk(map: ClientMap, text: string): string {
  const request = text.trim().replace(/\s+/g, " ");
  const name = map.title.trim() || "this map";
  if (/^using my via-mx map/i.test(request)) return `${request}\n${CLOSER}`;
  const sentence = /^[a-z]/.test(request) ? request : request.charAt(0).toLowerCase() + request.slice(1);
  return `Using my Via-MX map "${name}", ${sentence}\n${CLOSER}`;
}
