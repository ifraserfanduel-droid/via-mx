import { invitePath, type CollabInvite, type InviteRole } from "@via-mx/shared/collab/model";
import * as Crypto from "expo-crypto";

import { getSupabase } from "@/lib/supabase";

type Row = Record<string, unknown>;

interface StoredInvite {
  id: string;
  mapId: string;
  token: string;
  role: InviteRole;
  createdBy: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

function inviteFromRow(row: Row): StoredInvite {
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    token: String(row.token),
    role: row.role === "viewer" ? "viewer" : "editor",
    createdBy: String(row.created_by),
    expiresAt: row.expires_at ? String(row.expires_at) : null,
    revokedAt: row.revoked_at ? String(row.revoked_at) : null,
    createdAt: String(row.created_at),
  };
}

function inviteToRow(invite: StoredInvite) {
  return {
    id: invite.id,
    map_id: invite.mapId,
    token: invite.token,
    role: invite.role,
    created_by: invite.createdBy,
    expires_at: invite.expiresAt,
    revoked_at: invite.revokedAt,
    created_at: invite.createdAt,
  };
}

function activeInvite(invite: StoredInvite, now = Date.now()): boolean {
  if (invite.revokedAt) return false;
  if (!invite.expiresAt) return true;
  return Date.parse(invite.expiresAt) > now;
}

function presentInvite(invite: StoredInvite): CollabInvite {
  return {
    id: invite.id,
    role: invite.role,
    token: invite.token,
    path: invitePath(invite.token),
    createdAt: invite.createdAt,
  };
}

function inviteToken(): string {
  const bytes = Crypto.getRandomBytes(18);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let token = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i] ?? 0;
    const b = bytes[i + 1] ?? 0;
    const c = bytes[i + 2] ?? 0;
    const triple = (a << 16) | (b << 8) | c;
    token += alphabet[(triple >> 18) & 63];
    token += alphabet[(triple >> 12) & 63];
    if (i + 1 < bytes.length) token += alphabet[(triple >> 6) & 63];
    if (i + 2 < bytes.length) token += alphabet[triple & 63];
  }
  return token;
}

export async function listInvites(mapId: string): Promise<CollabInvite[]> {
  const { data, error } = await getSupabase().from("map_invites").select("*").eq("map_id", mapId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map(inviteFromRow).filter((invite) => activeInvite(invite)).map(presentInvite);
}

export async function createInvite(mapId: string, userId: string, role: InviteRole): Promise<CollabInvite> {
  if (role !== "editor" && role !== "viewer") throw new Error("Invite role must be editor or viewer.");
  const existing = (await listInvites(mapId)).find((invite) => invite.role === role);
  if (existing) return existing;
  const invite: StoredInvite = {
    id: Crypto.randomUUID(),
    mapId,
    token: inviteToken(),
    role,
    createdBy: userId,
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date().toISOString(),
  };
  const { error } = await getSupabase().from("map_invites").insert(inviteToRow(invite));
  if (error) throw new Error(error.message);
  return presentInvite(invite);
}

export async function revokeInvite(mapId: string, inviteId: string): Promise<void> {
  const { data, error } = await getSupabase()
    .from("map_invites")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", inviteId)
    .eq("map_id", mapId)
    .select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("Invite not found.");
}

export async function lookupInvite(token: string): Promise<StoredInvite | null> {
  const { data, error } = await getSupabase().from("map_invites").select("*").eq("token", token).maybeSingle();
  if (error) throw new Error(error.message);
  return data ? inviteFromRow(data as Row) : null;
}

export async function acceptInvite(
  token: string,
  userId: string,
  displayName: string,
): Promise<{ mapId: string; status: "joined" | "member" | "host" }> {
  const invite = await lookupInvite(token);
  if (!invite || !activeInvite(invite)) throw new Error("That invite link is no longer active.");
  const supabase = getSupabase();
  const { data: mapRow, error: mapError } = await supabase.from("maps").select("id, owner_id").eq("id", invite.mapId).maybeSingle();
  if (mapError) throw new Error(mapError.message);
  if (!mapRow) throw new Error("That trip is no longer available.");
  if (String(mapRow.owner_id) === userId) return { mapId: invite.mapId, status: "host" };
  const { data: existing, error: memberError } = await supabase
    .from("map_members")
    .select("user_id")
    .eq("map_id", invite.mapId)
    .eq("user_id", userId)
    .maybeSingle();
  if (memberError) throw new Error(memberError.message);
  if (existing) return { mapId: invite.mapId, status: "member" };
  const { error } = await supabase.from("map_members").insert({
    id: Crypto.randomUUID(),
    map_id: invite.mapId,
    user_id: userId,
    role: invite.role,
    display_name: displayName.trim() || "Traveler",
    joined_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  return { mapId: invite.mapId, status: "joined" };
}
