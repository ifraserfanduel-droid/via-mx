import type { ClientMap, UserProfile } from "../domain/types";

export const MCP_URL = "https://via-mx.vercel.app/api/mcp";

function placeName(map: ClientMap): string {
  return map.destination?.trim() || map.title.trim();
}

export function buildViaMxPrompt({
  map,
}: {
  profile?: UserProfile;
  map: ClientMap | null;
  mcpUrl?: string;
}): string {
  if (!map) {
    return "Use my Via-MX connector — first read get_ai_guide and get_user_profile, then help me build the right map for what I describe.";
  }
  const place = placeName(map);
  if (map.kind === "trip") {
    const stay = map.tripBrief.stayName?.trim();
    const stayBit = stay ? ` (staying at ${stay})` : "";
    return `Use my Via-MX connector — first read get_ai_guide, get_user_profile, and my **${place}** trip brief${stayBit}, then build my trip map and itinerary with both nearby spots and broader highlights.`;
  }
  return `Use my Via-MX connector — first read get_ai_guide and get_user_profile, then help me build my **${place}** local map with great spots that fit my taste.`;
}
