import "server-only";

import { randomBytes, randomUUID } from "node:crypto";

import type { Actor } from "@/lib/auth/context";
import {
  avatarColor,
  DEMO_MAYA_ID,
  initials,
  invitePath,
  isLiveLocation,
  isRecentLocation,
  type CollabInvite,
  type CollabMember,
  type InviteRole,
  type MemberRole,
  type InvitePreview,
  type PersonPin,
  type StoredInvite,
  type StoredLocation,
  type StoredMember,
} from "@/lib/collab/model";
import { withDemoDb } from "@/lib/demo/file-repo";
import { DomainError } from "@/lib/domain/errors";
import type { MapRecord } from "@/lib/domain/types";
import { countryFromLatLng } from "@/lib/places/locale";
import { readPlanSettings } from "@/lib/plan/records";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

type Gate = Pick<Actor, "userId" | "displayName" | "repo">;

function demoMode(): boolean {
  return !isSupabaseConfigured();
}

function admin() {
  if (!isServiceRoleConfigured()) {
    throw new DomainError("CONFIG", "Shared trips need the Supabase service role on the server.");
  }
  return createAdminClient();
}

function raise(error: { message?: string; code?: string } | null) {
  if (!error) return;
  if (error.code === "42P01") {
    throw new DomainError("CONFIG", "Apply supabase/migrations/20261213160000_shared_trips_and_live_location.sql first.");
  }
  throw new DomainError("CONFIG", error.message || "Shared trip storage failed.");
}

export function collabStatus(error: unknown): Response {
  if (error instanceof DomainError) {
    const status =
      error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : error.code === "INVALID" ? 400 : error.code === "APPLE" ? 502 : error.code === "SEARCH_LIMIT" ? 429 : 503;
    return Response.json({ error: error.message }, { status });
  }
  console.error(error);
  return Response.json({ error: "Something went wrong." }, { status: 500 });
}

function activeInvite(invite: StoredInvite, now = Date.now()): boolean {
  if (invite.revokedAt) return false;
  if (!invite.expiresAt) return true;
  return Date.parse(invite.expiresAt) > now;
}

export async function memberRole(userId: string, mapId: string): Promise<MemberRole | null> {
  if (demoMode()) {
    return withDemoDb(
      (db) => db.members.find((member) => member.mapId === mapId && member.userId === userId)?.role ?? null,
    );
  }
  if (!isServiceRoleConfigured()) return null;
  try {
    const { data, error } = await admin()
      .from("map_members")
      .select("role")
      .eq("map_id", mapId)
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return null;
    const role = data?.role;
    return role === "owner" || role === "editor" || role === "viewer" ? role : null;
  } catch {
    return null;
  }
}

export async function sharedMapIds(userId: string): Promise<string[]> {
  if (demoMode()) {
    return withDemoDb((db) => db.members.filter((member) => member.userId === userId).map((member) => member.mapId));
  }
  if (!isServiceRoleConfigured()) return [];
  try {
    const { data, error } = await admin().from("map_members").select("map_id").eq("user_id", userId);
    if (error) return [];
    return (data ?? []).map((row) => String(row.map_id));
  } catch {
    return [];
  }
}

export async function collaboratorCounts(mapIds: string[]): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (const id of mapIds) counts[id] = 0;
  if (mapIds.length === 0) return counts;
  if (demoMode()) {
    return withDemoDb((db) => {
      for (const member of db.members) {
        if (counts[member.mapId] != null) counts[member.mapId] += 1;
      }
      return counts;
    });
  }
  if (!isServiceRoleConfigured()) return counts;
  try {
    const { data, error } = await admin().from("map_members").select("map_id").in("map_id", mapIds);
    if (error) return counts;
    for (const row of data ?? []) {
      const id = String(row.map_id);
      if (counts[id] != null) counts[id] += 1;
    }
  } catch {
    return counts;
  }
  return counts;
}

export async function writeSharedMap(
  mapId: string,
  patch: Partial<Pick<MapRecord, "title" | "destination" | "startDate" | "endDate" | "coverEmoji" | "centerLat" | "centerLng" | "tripBrief" | "planSettings">>,
): Promise<void> {
  const stamp = new Date().toISOString();
  if (demoMode()) {
    await withDemoDb((db) => {
      const map = db.maps.find((item) => item.id === mapId);
      if (!map) throw new DomainError("NOT_FOUND", "Map not found.");
      if (patch.title != null) map.title = patch.title;
      if ("destination" in patch) map.destination = patch.destination ?? null;
      if ("startDate" in patch) map.startDate = patch.startDate ?? null;
      if ("endDate" in patch) map.endDate = patch.endDate ?? null;
      if (patch.coverEmoji != null) map.coverEmoji = patch.coverEmoji;
      if (patch.centerLat != null) map.centerLat = patch.centerLat;
      if (patch.centerLng != null) map.centerLng = patch.centerLng;
      if (patch.centerLat != null || patch.centerLng != null) {
        map.countryCode = countryFromLatLng(map.centerLat, map.centerLng);
      }
      if (patch.tripBrief) map.tripBrief = patch.tripBrief;
      if (patch.planSettings) map.planSettings = patch.planSettings;
      map.updatedAt = stamp;
    });
    return;
  }
  if (!isServiceRoleConfigured()) throw new DomainError("FORBIDDEN", "Only the host can change this.");
  const row: Record<string, unknown> = { updated_at: stamp };
  if (patch.title != null) row.title = patch.title;
  if ("destination" in patch) row.destination = patch.destination ?? null;
  if ("startDate" in patch) row.start_date = patch.startDate ?? null;
  if ("endDate" in patch) row.end_date = patch.endDate ?? null;
  if (patch.coverEmoji != null) row.cover_emoji = patch.coverEmoji;
  if (patch.centerLat != null) row.center_lat = patch.centerLat;
  if (patch.centerLng != null) row.center_lng = patch.centerLng;
  if (patch.tripBrief) row.trip_brief = patch.tripBrief;
  if (patch.planSettings) row.plan_settings = patch.planSettings;
  const { error } = await admin().from("maps").update(row).eq("id", mapId);
  if (error) throw new DomainError("CONFIG", error.message);
}

export async function touchSharedMap(mapId: string, extra?: { centerLat?: number; centerLng?: number }): Promise<void> {
  try {
    const stamp = new Date().toISOString();
    if (demoMode()) {
      await withDemoDb((db) => {
        const map = db.maps.find((item) => item.id === mapId);
        if (!map) return;
        map.updatedAt = stamp;
        if (extra?.centerLat != null) map.centerLat = extra.centerLat;
        if (extra?.centerLng != null) map.centerLng = extra.centerLng;
      });
      return;
    }
    if (!isServiceRoleConfigured()) return;
    const patch: Record<string, unknown> = { updated_at: stamp };
    if (extra?.centerLat != null) patch.center_lat = extra.centerLat;
    if (extra?.centerLng != null) patch.center_lng = extra.centerLng;
    await admin().from("maps").update(patch).eq("id", mapId);
  } catch (error) {
    console.error(error);
  }
}

async function requireAccess(actor: Gate, mapId: string): Promise<{ map: MapRecord; role: MemberRole }> {
  const owned = await actor.repo.getMapForOwner(actor.userId, mapId);
  if (owned) return { map: owned, role: "owner" };
  const role = await memberRole(actor.userId, mapId);
  if (!role) throw new DomainError("NOT_FOUND", "Map not found.");
  const map = await actor.repo.getMapById(mapId);
  if (!map) throw new DomainError("NOT_FOUND", "Map not found.");
  return { map, role };
}

async function displayName(userId: string, actor: Gate, stored: string | null): Promise<string> {
  if (stored?.trim()) return stored.trim();
  if (userId === actor.userId && actor.displayName?.trim()) return actor.displayName.trim();
  if (demoMode()) return "Traveler";
  const { data } = await admin().from("profiles").select("display_name").eq("id", userId).maybeSingle();
  const name = typeof data?.display_name === "string" ? data.display_name.trim() : "";
  return name || "Traveler";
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

async function readMembers(mapId: string): Promise<StoredMember[]> {
  if (demoMode()) return withDemoDb((db) => db.members.filter((member) => member.mapId === mapId));
  const { data, error } = await admin().from("map_members").select("*").eq("map_id", mapId);
  raise(error);
  return (data ?? []).map(memberFromRow);
}

async function readInvites(mapId: string): Promise<StoredInvite[]> {
  if (demoMode()) return withDemoDb((db) => db.invites.filter((invite) => invite.mapId === mapId));
  const { data, error } = await admin().from("map_invites").select("*").eq("map_id", mapId);
  raise(error);
  return (data ?? []).map(inviteFromRow);
}

export async function listTripPeople(actor: Gate, mapId: string): Promise<{
  role: MemberRole;
  members: CollabMember[];
  invites: CollabInvite[];
}> {
  const { map, role } = await requireAccess(actor, mapId);
  const rows = await readMembers(mapId);
  const ownerName = await displayName(map.ownerId, actor, null);
  const members: CollabMember[] = [
    toMember(map.ownerId, ownerName, "owner", avatarColor(map.ownerId), map.createdAt, map.ownerId === actor.userId),
  ];
  for (const row of rows) {
    if (row.userId === map.ownerId) continue;
    const name = await displayName(row.userId, actor, row.displayName);
    members.push(
      toMember(row.userId, name, row.role === "owner" ? "editor" : row.role, row.avatarColor, row.joinedAt, row.userId === actor.userId),
    );
  }
  const invites =
    role === "owner"
      ? (await readInvites(mapId)).filter((invite) => activeInvite(invite)).map(presentInvite)
      : [];
  return { role, members, invites };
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

export async function createInvite(actor: Gate, mapId: string, role: InviteRole): Promise<CollabInvite> {
  const { role: access } = await requireAccess(actor, mapId);
  if (access !== "owner") throw new DomainError("FORBIDDEN", "Only the host can invite people.");
  if (role !== "editor" && role !== "viewer") throw new DomainError("INVALID", "Invite role must be editor or viewer.");
  const existing = (await readInvites(mapId)).find((invite) => invite.role === role && activeInvite(invite));
  if (existing) return presentInvite(existing);
  const invite: StoredInvite = {
    id: randomUUID(),
    mapId,
    token: randomBytes(18).toString("base64url"),
    role,
    createdBy: actor.userId,
    expiresAt: null,
    revokedAt: null,
    createdAt: new Date().toISOString(),
  };
  if (demoMode()) {
    await withDemoDb((db) => {
      db.invites.push(invite);
    });
  } else {
    const { error } = await admin().from("map_invites").insert(inviteToRow(invite));
    raise(error);
  }
  return presentInvite(invite);
}

export async function revokeInvite(actor: Gate, mapId: string, inviteId: string): Promise<void> {
  const { role } = await requireAccess(actor, mapId);
  if (role !== "owner") throw new DomainError("FORBIDDEN", "Only the host can reset an invite link.");
  const stamp = new Date().toISOString();
  if (demoMode()) {
    const updated = await withDemoDb((db) => {
      const invite = db.invites.find((item) => item.id === inviteId && item.mapId === mapId);
      if (!invite) return false;
      invite.revokedAt = stamp;
      return true;
    });
    if (!updated) throw new DomainError("NOT_FOUND", "Invite not found.");
    return;
  }
  const { data, error } = await admin()
    .from("map_invites")
    .update({ revoked_at: stamp })
    .eq("id", inviteId)
    .eq("map_id", mapId)
    .select("id");
  raise(error);
  if (!data?.length) throw new DomainError("NOT_FOUND", "Invite not found.");
}

export async function removeMember(actor: Gate, mapId: string, userId: string): Promise<void> {
  const { map, role } = await requireAccess(actor, mapId);
  if (userId === map.ownerId) throw new DomainError("FORBIDDEN", "The host stays on this trip.");
  if (userId !== actor.userId && role !== "owner") {
    throw new DomainError("FORBIDDEN", "Only the host can remove someone else.");
  }
  if (demoMode()) {
    await withDemoDb((db) => {
      db.members = db.members.filter((member) => !(member.mapId === mapId && member.userId === userId));
      db.locations = db.locations.filter((location) => !(location.mapId === mapId && location.userId === userId));
    });
    return;
  }
  const { error } = await admin().from("map_members").delete().eq("map_id", mapId).eq("user_id", userId);
  raise(error);
  await admin().from("map_member_locations").delete().eq("map_id", mapId).eq("user_id", userId);
}

export async function previewInvite(token: string): Promise<InvitePreview | null> {
  const invite = await findInvite(token);
  if (!invite || invite.revokedAt) return null;
  const map = await mapById(invite.mapId);
  if (!map) return null;
  const inviterName = await inviter(invite.createdBy);
  return {
    mapId: map.id,
    title: map.title,
    destination: map.destination,
    coverEmoji: map.coverEmoji,
    inviterName,
    role: invite.role,
    expired: !activeInvite(invite),
  };
}

export async function acceptInvite(actor: Gate, token: string): Promise<{ mapId: string; status: "joined" | "member" | "host" }> {
  const invite = await findInvite(token);
  if (!invite || !activeInvite(invite)) throw new DomainError("NOT_FOUND", "That invite link is no longer active.");
  const map = await mapById(invite.mapId);
  if (!map) throw new DomainError("NOT_FOUND", "That trip is no longer available.");
  if (map.ownerId === actor.userId) return { mapId: map.id, status: "host" };
  const existing = await memberRole(actor.userId, map.id);
  if (existing) return { mapId: map.id, status: "member" };
  const name = actor.displayName?.trim() || "Traveler";
  const member: StoredMember = {
    id: randomUUID(),
    mapId: map.id,
    userId: actor.userId,
    role: invite.role,
    displayName: name,
    avatarColor: avatarColor(actor.userId),
    joinedAt: new Date().toISOString(),
  };
  if (demoMode()) {
    await withDemoDb((db) => {
      db.members.push(member);
    });
  } else {
    const { error } = await admin().from("map_members").insert(memberToRow(member));
    raise(error);
  }
  return { mapId: map.id, status: "joined" };
}

async function findInvite(token: string): Promise<StoredInvite | null> {
  if (demoMode()) return withDemoDb((db) => db.invites.find((invite) => invite.token === token) ?? null);
  const { data, error } = await admin().from("map_invites").select("*").eq("token", token).maybeSingle();
  raise(error);
  return data ? inviteFromRow(data) : null;
}

async function mapById(mapId: string): Promise<MapRecord | null> {
  if (demoMode()) return withDemoDb((db) => db.maps.find((map) => map.id === mapId) ?? null);
  const { data, error } = await admin().from("maps").select("*").eq("id", mapId).maybeSingle();
  raise(error);
  if (!data) return null;
  return {
    id: String(data.id),
    ownerId: String(data.owner_id),
    title: String(data.title),
    slug: String(data.slug),
    kind: data.kind === "hometown" ? "hometown" : "trip",
    destination: data.destination ? String(data.destination) : null,
    description: data.description ? String(data.description) : null,
    startDate: data.start_date ? String(data.start_date) : null,
    endDate: data.end_date ? String(data.end_date) : null,
    coverEmoji: String(data.cover_emoji ?? "map"),
    isPublic: Boolean(data.is_public),
    shareScope: data.share_scope === "visited" ? "visited" : "all",
    centerLat: Number(data.center_lat ?? 0),
    centerLng: Number(data.center_lng ?? 0),
    countryCode: typeof data.country_code === "string" ? data.country_code : null,
    tripBrief: {},
    planSettings: readPlanSettings(data.plan_settings),
    createdAt: String(data.created_at),
    updatedAt: String(data.updated_at),
  };
}

async function inviter(userId: string): Promise<string> {
  if (demoMode()) {
    return withDemoDb((db) => {
      const member = db.members.find((item) => item.userId === userId && item.displayName);
      if (member?.displayName) return member.displayName;
      return "Demo traveler";
    });
  }
  const { data } = await admin().from("profiles").select("display_name").eq("id", userId).maybeSingle();
  const name = typeof data?.display_name === "string" ? data.display_name.trim() : "";
  return name || "Traveler";
}

export async function listLocations(actor: Gate, mapId: string): Promise<PersonPin[]> {
  await requireAccess(actor, mapId);
  const people = await listTripPeople(actor, mapId);
  const byUser = new Map(people.members.map((member) => [member.userId, member]));
  const rows = await readLocations(mapId);
  const pins: PersonPin[] = [];
  for (const row of rows) {
    const shown = presentLocation(row);
    if (!isRecentLocation(shown.updatedAt)) continue;
    const person = byUser.get(row.userId);
    pins.push({
      userId: row.userId,
      name: person?.displayName ?? "Traveler",
      initials: person?.initials ?? "?",
      color: person?.avatarColor ?? "#D97706",
      lat: shown.lat,
      lng: shown.lng,
      accuracyM: shown.accuracyM,
      statusNote: shown.statusNote,
      sharingUntil: shown.sharingUntil,
      updatedAt: shown.updatedAt,
      isLive: isLiveLocation(shown.updatedAt, shown.sharingUntil),
    });
  }
  return pins;
}

function presentLocation(row: StoredLocation): StoredLocation {
  if (row.userId !== DEMO_MAYA_ID || !demoMode()) return row;
  return {
    ...row,
    updatedAt: new Date().toISOString(),
    sharingUntil: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
  };
}

async function readLocations(mapId: string): Promise<StoredLocation[]> {
  if (demoMode()) return withDemoDb((db) => db.locations.filter((location) => location.mapId === mapId));
  const { data, error } = await admin().from("map_member_locations").select("*").eq("map_id", mapId);
  raise(error);
  return (data ?? []).map(locationFromRow);
}

export async function saveLocation(
  actor: Gate,
  mapId: string,
  input: { lat: number; lng: number; accuracyM?: number | null; heading?: number | null; sharingUntil?: string | null; statusNote?: string | null },
): Promise<PersonPin> {
  await requireAccess(actor, mapId);
  if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng) || Math.abs(input.lat) > 90 || Math.abs(input.lng) > 180) {
    throw new DomainError("INVALID", "That location is not a valid coordinate.");
  }
  const note = input.statusNote?.trim() ? input.statusNote.trim().slice(0, 80) : null;
  const stamp = new Date().toISOString();
  const existing = (await readLocations(mapId)).find((location) => location.userId === actor.userId);
  const row: StoredLocation = {
    id: existing?.id ?? randomUUID(),
    mapId,
    userId: actor.userId,
    lat: input.lat,
    lng: input.lng,
    accuracyM: input.accuracyM ?? null,
    heading: input.heading ?? null,
    sharingUntil: input.sharingUntil ?? null,
    statusNote: note,
    updatedAt: stamp,
  };
  if (demoMode()) {
    await withDemoDb((db) => {
      const index = db.locations.findIndex((location) => location.mapId === mapId && location.userId === actor.userId);
      if (index >= 0) db.locations[index] = row;
      else db.locations.push(row);
    });
  } else {
    const { error } = await admin().from("map_member_locations").upsert(locationToRow(row), { onConflict: "map_id,user_id" });
    raise(error);
  }
  const name = actor.displayName?.trim() || "Traveler";
  return {
    userId: actor.userId,
    name,
    initials: initials(name),
    color: avatarColor(actor.userId),
    lat: row.lat,
    lng: row.lng,
    accuracyM: row.accuracyM,
    statusNote: row.statusNote,
    sharingUntil: row.sharingUntil,
    updatedAt: row.updatedAt,
    isLive: isLiveLocation(row.updatedAt, row.sharingUntil),
  };
}

export async function clearLocation(actor: Gate, mapId: string): Promise<void> {
  await requireAccess(actor, mapId);
  if (demoMode()) {
    await withDemoDb((db) => {
      db.locations = db.locations.filter((location) => !(location.mapId === mapId && location.userId === actor.userId));
    });
    return;
  }
  const { error } = await admin().from("map_member_locations").delete().eq("map_id", mapId).eq("user_id", actor.userId);
  raise(error);
}

function memberFromRow(row: Record<string, unknown>): StoredMember {
  const role = row.role === "owner" || row.role === "viewer" ? row.role : "editor";
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    userId: String(row.user_id),
    role,
    displayName: row.display_name ? String(row.display_name) : null,
    avatarColor: String(row.avatar_color ?? "#D97706"),
    joinedAt: String(row.joined_at),
  };
}

function memberToRow(member: StoredMember) {
  return {
    id: member.id,
    map_id: member.mapId,
    user_id: member.userId,
    role: member.role,
    display_name: member.displayName,
    avatar_color: member.avatarColor,
    joined_at: member.joinedAt,
  };
}

function inviteFromRow(row: Record<string, unknown>): StoredInvite {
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

function locationFromRow(row: Record<string, unknown>): StoredLocation {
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
