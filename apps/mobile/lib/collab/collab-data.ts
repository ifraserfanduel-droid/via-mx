import {
  avatarColor,
  initials,
  isLiveLocation,
  isRecentLocation,
  type CollabMember,
  type MemberRole,
  type PersonPin,
  type StoredLocation,
} from "@via-mx/shared/collab/model";
import { DomainError } from "@via-mx/shared/domain/errors";
import { assertCoord } from "@via-mx/shared/domain/text";
import * as Crypto from "expo-crypto";

import { blockedUserIds } from "@/lib/moderation/moderation";
import { getSupabase } from "@/lib/supabase";

type Row = Record<string, unknown>;

function memberFromRow(row: Row) {
  const roleRaw = row.role;
  const role: MemberRole =
    roleRaw === "owner" || roleRaw === "editor" || roleRaw === "viewer" ? roleRaw : "editor";
  return {
    userId: String(row.user_id),
    role,
    displayName: typeof row.display_name === "string" ? row.display_name : null,
    avatarColor: typeof row.avatar_color === "string" ? row.avatar_color : avatarColor(String(row.user_id)),
    joinedAt: String(row.joined_at),
  };
}

function locationFromRow(row: Row): StoredLocation {
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    userId: String(row.user_id),
    lat: Number(row.lat),
    lng: Number(row.lng),
    accuracyM: row.accuracy_m == null ? null : Number(row.accuracy_m),
    heading: row.heading == null ? null : Number(row.heading),
    sharingUntil: row.sharing_until ? String(row.sharing_until) : null,
    statusNote: row.status_note ? String(row.status_note) : null,
    updatedAt: String(row.updated_at),
  };
}

function locationToRow(location: StoredLocation) {
  return {
    id: location.id,
    map_id: location.mapId,
    user_id: location.userId,
    lat: location.lat,
    lng: location.lng,
    accuracy_m: location.accuracyM,
    heading: location.heading,
    sharing_until: location.sharingUntil,
    status_note: location.statusNote,
    updated_at: location.updatedAt,
  };
}

function resolveDisplayName(
  userId: string,
  youId: string,
  memberName: string | null,
  yourLabel: string,
): string {
  if (userId === youId) return yourLabel;
  const trimmed = memberName?.trim();
  return trimmed || "Traveler";
}

function toMember(
  userId: string,
  name: string,
  role: MemberRole,
  color: string,
  joinedAt: string,
  isYou: boolean,
): CollabMember {
  return { userId, displayName: name, initials: initials(name), role, avatarColor: color, joinedAt, isYou };
}

export function labelForUser(user: { id: string; user_metadata?: Record<string, unknown>; email?: string | null }): string {
  const meta = user.user_metadata;
  const name =
    (typeof meta?.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta?.name === "string" && meta.name.trim()) ||
    user.email?.split("@")[0] ||
    "Traveler";
  return name;
}

export async function listTripPeople(
  mapId: string,
  userId: string,
  yourLabel: string,
): Promise<{ role: MemberRole; members: CollabMember[] }> {
  const supabase = getSupabase();
  const { data: mapRow, error: mapError } = await supabase.from("maps").select("owner_id, created_at").eq("id", mapId).maybeSingle();
  if (mapError) throw new Error(mapError.message);
  // A shared version of someone's private map: visitors can look, and nobody is listed.
  if (!mapRow) return { role: "viewer", members: [] };

  const ownerId = String(mapRow.owner_id);
  const createdAt = String(mapRow.created_at);
  const { data: memberRows, error: memberError } = await supabase.from("map_members").select("*").eq("map_id", mapId);
  if (memberError) throw new Error(memberError.message);

  const stored = (memberRows ?? []).map((row) => memberFromRow(row as Row));
  const youMember = stored.find((item) => item.userId === userId);

  let role: MemberRole = "viewer";
  if (ownerId === userId) role = "owner";
  else if (youMember) role = youMember.role === "owner" ? "editor" : youMember.role;

  const ownerName = resolveDisplayName(ownerId, userId, null, yourLabel);
  const members: CollabMember[] = [
    toMember(ownerId, ownerId === userId ? yourLabel : ownerName, "owner", avatarColor(ownerId), createdAt, ownerId === userId),
  ];

  for (const row of stored) {
    if (row.userId === ownerId) continue;
    const name = resolveDisplayName(row.userId, userId, row.displayName, yourLabel);
    members.push(
      toMember(
        row.userId,
        name,
        row.role === "owner" ? "editor" : row.role,
        row.avatarColor,
        row.joinedAt,
        row.userId === userId,
      ),
    );
  }

  return { role, members };
}

export async function listLocationPins(mapId: string, userId: string, yourLabel: string): Promise<PersonPin[]> {
  const [{ members }, blocked, rows] = await Promise.all([
    listTripPeople(mapId, userId, yourLabel),
    blockedUserIds(),
    getSupabase()
      .from("map_member_locations")
      .select("*")
      .eq("map_id", mapId)
      .then(({ data, error }) => {
        if (error) throw new Error(error.message);
        return (data ?? []).map((row) => locationFromRow(row as Row));
      }),
  ]);

  const byUser = new Map(members.map((member) => [member.userId, member]));
  const pins: PersonPin[] = [];
  for (const row of rows) {
    if (blocked.has(row.userId) || !isRecentLocation(row.updatedAt)) continue;
    const person = byUser.get(row.userId);
    pins.push({
      userId: row.userId,
      name: person?.displayName ?? "Traveler",
      initials: person?.initials ?? "?",
      color: person?.avatarColor ?? avatarColor(row.userId),
      lat: row.lat,
      lng: row.lng,
      accuracyM: row.accuracyM,
      statusNote: row.statusNote,
      sharingUntil: row.sharingUntil,
      updatedAt: row.updatedAt,
      isLive: isLiveLocation(row.updatedAt, row.sharingUntil),
    });
  }
  return pins;
}

export async function saveMemberLocation(
  mapId: string,
  userId: string,
  _yourLabel: string,
  input: {
    lat: number;
    lng: number;
    accuracyM?: number | null;
    heading?: number | null;
    sharingUntil?: string | null;
    statusNote?: string | null;
  },
): Promise<void> {
  assertCoord(input.lat, input.lng);
  const note = input.statusNote?.trim() ? input.statusNote.trim().slice(0, 80) : null;
  const stamp = new Date().toISOString();
  const supabase = getSupabase();

  const { data: existingRows, error: readError } = await supabase
    .from("map_member_locations")
    .select("id")
    .eq("map_id", mapId)
    .eq("user_id", userId)
    .maybeSingle();
  if (readError) throw new Error(readError.message);

  const row: StoredLocation = {
    id: existingRows?.id ? String(existingRows.id) : Crypto.randomUUID(),
    mapId,
    userId,
    lat: input.lat,
    lng: input.lng,
    accuracyM: input.accuracyM ?? null,
    heading: input.heading ?? null,
    sharingUntil: input.sharingUntil ?? null,
    statusNote: note,
    updatedAt: stamp,
  };

  const { error } = await supabase.from("map_member_locations").upsert(locationToRow(row), { onConflict: "map_id,user_id" });
  if (error) {
    if (error.message.includes("violates")) throw new DomainError("FORBIDDEN", "You cannot share location on this map.");
    throw new Error(error.message);
  }
}

export async function clearMemberLocation(mapId: string, userId: string): Promise<void> {
  const { error } = await getSupabase().from("map_member_locations").delete().eq("map_id", mapId).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function removeMapMember(mapId: string, targetUserId: string): Promise<void> {
  const { error } = await getSupabase().from("map_members").delete().eq("map_id", mapId).eq("user_id", targetUserId);
  if (error) throw new Error(error.message);
  await getSupabase().from("map_member_locations").delete().eq("map_id", mapId).eq("user_id", targetUserId);
}