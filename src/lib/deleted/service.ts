import "server-only";

import type { Actor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { createClient } from "@/lib/supabase/server";

export interface DeletedPlace {
  id: string;
  name: string;
  listName: string | null;
  deletedAt: string;
}

/** Places removed from a map in the last 30 days, newest first. Empty for people who can't edit it. */
export async function listDeletedPlaces(actor: Actor, mapId: string): Promise<DeletedPlace[]> {
  if (actor.mode === "demo") return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_deleted_places", { p_map_id: mapId });
  if (error) throw new DomainError("DATABASE", "Could not load deleted places. Try again.");
  return ((data ?? []) as { place_id: string; name: string; list_name: string | null; deleted_at: string }[]).map((row) => ({
    id: row.place_id,
    name: row.name,
    listName: row.list_name,
    deletedAt: row.deleted_at,
  }));
}

const SHOWN_AS_WRITTEN = new Set(["P0002", "P0003"]);

/** Puts a place back with its notes, links and plan stops. */
export async function restorePlace(actor: Actor, placeId: string): Promise<void> {
  if (actor.mode === "demo") throw new DomainError("FORBIDDEN", "Sign in with your own account to put places back.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("restore_deleted_place", { p_place_id: placeId });
  if (!error) return;
  if (SHOWN_AS_WRITTEN.has(error.code)) throw new DomainError("NOT_FOUND", error.message);
  console.error(error);
  throw new DomainError("DATABASE", "Could not put that place back. Try again.");
}
