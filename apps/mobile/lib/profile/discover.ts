import type { DiscoverMap } from "@via-mx/shared/domain/types";

import { getSupabase } from "@/lib/supabase";

export async function discoverPublicMaps(city: string | null): Promise<DiscoverMap[]> {
  const query = city?.trim() ?? "";
  const { data, error } = await getSupabase().rpc("discover_shared", { city: query });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    title: String(row.title),
    slug: String(row.slug),
    destination: typeof row.destination === "string" ? row.destination : null,
    coverEmoji: String(row.cover_emoji ?? "map"),
    creatorName: String(row.creator_name ?? "Traveler"),
    placeCount: Number(row.place_count ?? 0),
    createdAt: String(row.created_at ?? ""),
    isVersion: row.is_version === true,
    isMine: row.is_mine === true,
  }));
}