import type { PlacePhotoAttribution, PlacePhotoRef } from "@/lib/domain/types";

export function isPlacePhotoName(name: string): boolean {
  if (name.length < 16 || name.length > 1500 || name.includes("..")) return false;
  const match = /^places\/([^/]+)\/photos\/([^/]+)$/.exec(name);
  if (!match) return false;
  return safeId(match[1]) && safeId(match[2]);
}

function safeId(value: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(value);
}

export function photoRefsFromJson(value: unknown): PlacePhotoRef[] | null {
  if (!Array.isArray(value)) return null;
  const photos: PlacePhotoRef[] = [];
  for (const item of value) {
    const photo = photoFromJson(item);
    if (!photo) continue;
    photos.push(photo);
    if (photos.length === 5) break;
  }
  return photos;
}

function photoFromJson(value: unknown): PlacePhotoRef | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name : "";
  if (!isPlacePhotoName(name)) return null;
  return { name, attributions: attributionsFromJson(record.attributions) };
}

function attributionsFromJson(value: unknown): PlacePhotoAttribution[] {
  if (!Array.isArray(value)) return [];
  const attributions: PlacePhotoAttribution[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const displayName = typeof record.displayName === "string" ? record.displayName.trim() : "";
    if (!displayName) continue;
    attributions.push({
      displayName,
      uri: httpUrl(record.uri),
      photoUri: httpUrl(record.photoUri),
    });
    if (attributions.length === 3) break;
  }
  return attributions;
}

function httpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function placePhotoMediaPath(name: string): string {
  return `/api/places/photos/media?name=${encodeURIComponent(name)}`;
}
