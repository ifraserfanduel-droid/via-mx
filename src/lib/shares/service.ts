import "server-only";

import { SHARE_COLUMNS, shareArguments, shareFromRow, type MapShare, type ShareDraft } from "@via-mx/shared/domain/shares";

import type { Actor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import type { PublicAtlas } from "@/lib/domain/types";
import { listFromRow, mapFromRow, placeFromRow } from "@/lib/supabase/repository";
import { createClient } from "@/lib/supabase/server";

type Row = Record<string, unknown>;

function needsAccount(actor: Actor) {
  if (actor.mode === "demo") throw new DomainError("FORBIDDEN", "Sign in with your own account to share a map.");
}

/** This person's own shared versions of one map, newest first. Row access hides everyone else's. */
export async function listShares(actor: Actor, mapId: string): Promise<MapShare[]> {
  if (actor.mode === "demo") return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("map_shares").select(SHARE_COLUMNS).eq("map_id", mapId).order("created_at", { ascending: false });
  if (error) throw new DomainError("DATABASE", error.message);
  return ((data ?? []) as unknown as Row[]).map(shareFromRow);
}

export async function saveShare(actor: Actor, draft: ShareDraft): Promise<MapShare> {
  needsAccount(actor);
  const supabase = await createClient();
  const saved = await supabase.rpc("save_map_share", shareArguments(draft));
  if (saved.error) throw new DomainError("DATABASE", saved.error.message);
  const { data, error } = await supabase.from("map_shares").select(SHARE_COLUMNS).eq("id", saved.data).single();
  if (error) throw new DomainError("DATABASE", error.message);
  return shareFromRow(data as unknown as Row);
}

export async function deleteShare(actor: Actor, id: string): Promise<void> {
  needsAccount(actor);
  const supabase = await createClient();
  const { error } = await supabase.from("map_shares").delete().eq("id", id);
  if (error) throw new DomainError("DATABASE", error.message);
}

/** A version of a private map, as visitors see it. */
export async function loadSharedVersion(slug: string): Promise<PublicAtlas | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("shared_map", { share_key: slug });
  if (error) throw new DomainError("DATABASE", error.message);
  if (!data) return null;
  const found = data as { map: Row; lists: Row[]; places: Row[] };
  const { ownerId: _private, ...map } = mapFromRow(found.map);
  return {
    map: { ...map, tripBrief: map.tripBrief ?? {}, planSettings: map.planSettings ?? {} },
    lists: found.lists.map(listFromRow),
    places: found.places.map(placeFromRow),
    days: [],
    stops: [],
    sources: [],
    notes: [],
    noteLinks: [],
  };
}
