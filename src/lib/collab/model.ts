export const DEMO_MAYA_ID = "00000000-0000-4000-8000-000000000002";

export type MemberRole = "owner" | "editor" | "viewer";
export type InviteRole = "editor" | "viewer";
export type ShareWindow = "off" | "1h" | "4h" | "open";

export interface CollabMember {
  userId: string;
  displayName: string;
  initials: string;
  role: MemberRole;
  avatarColor: string;
  joinedAt: string;
  isYou: boolean;
}

export interface CollabInvite {
  id: string;
  role: InviteRole;
  token: string;
  path: string;
  createdAt: string;
}

export interface InvitePreview {
  mapId: string;
  title: string;
  destination: string | null;
  coverEmoji: string;
  inviterName: string;
  role: InviteRole;
  expired: boolean;
}

export interface PersonPin {
  userId: string;
  name: string;
  initials: string;
  color: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
  statusNote: string | null;
  sharingUntil: string | null;
  updatedAt: string;
  isLive: boolean;
}

export interface StoredMember {
  id: string;
  mapId: string;
  userId: string;
  role: MemberRole;
  displayName: string | null;
  avatarColor: string;
  joinedAt: string;
}

export interface StoredInvite {
  id: string;
  mapId: string;
  token: string;
  role: InviteRole;
  createdBy: string;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface StoredLocation {
  id: string;
  mapId: string;
  userId: string;
  lat: number;
  lng: number;
  accuracyM: number | null;
  heading: number | null;
  sharingUntil: string | null;
  statusNote: string | null;
  updatedAt: string;
}

const COLORS = ["#D97706", "#0E6B63", "#2A4B7C", "#A33B4A", "#5C6B32", "#6D4C7D"];

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "?";
}

export function avatarColor(seed: string): string {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length] ?? COLORS[0];
}

export function invitePath(token: string): string {
  return `/join/${token}`;
}

export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - Date.parse(iso)) / 1000);
  if (!Number.isFinite(seconds) || seconds < 10) return "Updated just now";
  if (seconds < 60) return `Updated ${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `Updated ${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  return `Updated ${hours}h ago`;
}

export function isLiveLocation(updatedAt: string, sharingUntil: string | null, now = Date.now()): boolean {
  const age = now - Date.parse(updatedAt);
  if (!Number.isFinite(age) || age < 0 || age > 120_000) return false;
  if (!sharingUntil) return true;
  return Date.parse(sharingUntil) > now;
}

export function isRecentLocation(updatedAt: string, now = Date.now()): boolean {
  const age = now - Date.parse(updatedAt);
  return Number.isFinite(age) && age >= 0 && age < 6 * 60 * 60 * 1000;
}

export function sharingUntilFor(mode: ShareWindow, now = Date.now()): string | null {
  if (mode === "off") return null;
  if (mode === "open") return null;
  const hours = mode === "1h" ? 1 : 4;
  return new Date(now + hours * 60 * 60 * 1000).toISOString();
}
