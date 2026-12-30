import { SHARE_COLUMNS, shareArguments, shareFromRow, type MapShare, type ShareDraft } from "@via-mx/shared/domain/shares";

import { webAppOrigin } from "@/lib/env-web";
import { getSupabase } from "@/lib/supabase";

/** This person's own shared versions of one map, newest first. Row access hides everyone else's. */
export async function listShares(mapId: string): Promise<MapShare[]> {
  const { data, error } = await getSupabase().from("map_shares").select(SHARE_COLUMNS).eq("map_id", mapId).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Record<string, unknown>[]).map(shareFromRow);
}

export async function saveShare(draft: ShareDraft): Promise<MapShare> {
  const supabase = getSupabase();
  const saved = await supabase.rpc("save_map_share", shareArguments(draft));
  if (saved.error) throw new Error(saved.error.message);
  const { data, error } = await supabase.from("map_shares").select(SHARE_COLUMNS).eq("id", saved.data).single();
  if (error) throw new Error(error.message);
  return shareFromRow(data as unknown as Record<string, unknown>);
}

export async function deleteShare(id: string): Promise<void> {
  const { error } = await getSupabase().from("map_shares").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export function shareUrl(slug: string): string {
  return `${webAppOrigin()}/m/${slug}`;
}
