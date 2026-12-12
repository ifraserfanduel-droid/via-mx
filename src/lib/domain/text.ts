import { DomainError } from "@/lib/domain/errors";

export function nowIso(): string {
  return new Date().toISOString();
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || "map"}-${suffix}`;
}

export function cleanOptionalText(
  value: string | null | undefined,
  max: number,
  field: string,
): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) {
    throw new DomainError("INVALID", `${field} must be ${max} characters or fewer.`);
  }
  return trimmed;
}

export function requireText(value: string | null | undefined, max: number, field: string): string {
  const text = cleanOptionalText(value, max, field);
  if (!text) throw new DomainError("INVALID", `${field} is required.`);
  return text;
}

export function cleanDate(value: string | null | undefined, field: string): string | null {
  if (value == null || value.trim() === "") return null;
  const date = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    throw new DomainError("INVALID", `${field} must be a YYYY-MM-DD date.`);
  }
  return date;
}

export function assertDateOrder(start: string | null, end: string | null): void {
  if (start && end && end < start) {
    throw new DomainError("INVALID", "The end date must be on or after the start date.");
  }
}

export function cleanEmoji(value: string | null | undefined, fallback: string): string {
  const emoji = (value ?? "").trim();
  if (!emoji) return fallback;
  if (emoji.length > 16) throw new DomainError("INVALID", "Emoji pins must be 16 characters or fewer.");
  return emoji;
}

export function cleanColor(value: string): string {
  const color = value.trim().toLowerCase();
  if (!/^#[0-9a-f]{6}$/.test(color)) {
    throw new DomainError("INVALID", "List color must be a hex value like #0e6b63.");
  }
  return color;
}

export function cleanTags(tags: string[] | undefined): string[] {
  if (!tags) return [];
  const cleaned = tags.map((tag) => tag.trim()).filter(Boolean).map((tag) => tag.slice(0, 32));
  return [...new Set(cleaned)].slice(0, 12);
}

export function assertCoord(lat: number, lng: number): void {
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new DomainError("INVALID", "Latitude must be between -90 and 90.");
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new DomainError("INVALID", "Longitude must be between -180 and 180.");
  }
}

export function formatReviewCount(count: number | null): string | null {
  if (count == null) return null;
  if (count >= 1000) {
    const compact = count >= 10000 ? Math.round(count / 1000) : Math.round(count / 100) / 10;
    return `${compact}k reviews`;
  }
  return `${count} review${count === 1 ? "" : "s"}`;
}

export function hoursForToday(lines: string[], now = new Date()): string | null {
  if (lines.length === 0) return null;
  const day = now.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase();
  return lines.find((line) => line.toLowerCase().startsWith(day)) ?? lines[0] ?? null;
}

export function priceLabel(level: string | null): string | null {
  switch (level) {
    case "PRICE_LEVEL_FREE":
    case "Free":
      return "Free";
    case "PRICE_LEVEL_INEXPENSIVE":
    case "$":
      return "$";
    case "PRICE_LEVEL_MODERATE":
    case "$$":
      return "$$";
    case "PRICE_LEVEL_EXPENSIVE":
    case "$$$":
      return "$$$";
    case "PRICE_LEVEL_VERY_EXPENSIVE":
    case "$$$$":
      return "$$$$";
    default:
      return null;
  }
}

export function googlePlaceUrl(place: {
  lat: number;
  lng: number;
  googlePlaceId: string | null;
  googleMapsUrl: string | null;
}): string {
  if (place.googleMapsUrl) return place.googleMapsUrl;
  const query = `${place.lat},${place.lng}`;
  if (place.googlePlaceId && !place.googlePlaceId.startsWith("demo:")) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}&query_place_id=${encodeURIComponent(place.googlePlaceId)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earth = 6371000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earth * Math.asin(Math.min(1, Math.sqrt(h)));
}
