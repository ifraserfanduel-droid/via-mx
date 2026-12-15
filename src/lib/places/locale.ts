import type { CompositionSlice, PlaceComposition } from "@/lib/places/composition";
import { isIconName } from "@/lib/icons/catalog";
import { normalizeIcon } from "@/lib/places/taxonomy";

export interface MapEmojiContext {
  countryCode: string | null;
}

export interface IconChoice {
  key: string;
}

/** National cuisine slug -> ISO country where that flag is the local cuisine. */
export const CUISINE_COUNTRY: Record<string, string> = {
  mexican: "MX",
  italian: "IT",
  japanese: "JP",
  indian: "IN",
  thai: "TH",
  spanish: "ES",
  french: "FR",
  greek: "GR",
  korean: "KR",
  chinese: "CN",
  vietnamese: "VN",
  "middle-eastern": "LB",
  turkish: "TR",
  scottish: "GB",
  british: "GB",
  american: "US",
  peruvian: "PE",
  portuguese: "PT",
};

const DISH_HINTS: Record<string, [RegExp, string][]> = {
  mexican: [[/taco|taqueria|burrito/, "tacos"]],
  italian: [[/pizza|pizzeria/, "pizza"]],
  japanese: [[/ramen/, "ramen"]],
  french: [[/patisserie|bakery|croissant/, "bakery"]],
  american: [[/burger|steak/, "steak"]],
};

interface CountryBox {
  code: string;
  south: number;
  north: number;
  west: number;
  east: number;
}

const COUNTRY_BOXES: CountryBox[] = [
  { code: "GB", south: 49.8, north: 60.9, west: -8.7, east: 1.8 },
  { code: "IE", south: 51.4, north: 55.5, west: -10.6, east: -5.4 },
  { code: "PT", south: 36.9, north: 42.2, west: -9.6, east: -6.1 },
  { code: "ES", south: 36.0, north: 43.8, west: -9.4, east: 3.4 },
  { code: "FR", south: 41.3, north: 51.1, west: -5.2, east: 9.6 },
  { code: "IT", south: 36.6, north: 47.1, west: 6.6, east: 18.6 },
  { code: "GR", south: 34.8, north: 41.8, west: 19.3, east: 28.3 },
  { code: "TR", south: 35.8, north: 42.2, west: 26.0, east: 44.8 },
  { code: "LB", south: 33.05, north: 34.7, west: 35.1, east: 36.65 },
  { code: "MX", south: 14.5, north: 32.8, west: -118.5, east: -86.5 },
  { code: "US", south: 24.4, north: 49.4, west: -125.0, east: -66.8 },
  { code: "PE", south: -18.4, north: 0.0, west: -81.4, east: -68.6 },
  { code: "IN", south: 6.7, north: 35.6, west: 68.1, east: 97.4 },
  { code: "TH", south: 5.6, north: 20.5, west: 97.3, east: 105.7 },
  { code: "VN", south: 8.4, north: 23.4, west: 102.1, east: 109.5 },
  { code: "CN", south: 18.1, north: 53.6, west: 73.5, east: 134.8 },
  { code: "KR", south: 33.1, north: 38.7, west: 124.6, east: 131.9 },
  { code: "JP", south: 24.0, north: 45.6, west: 122.9, east: 153.9 },
];

export function countryFromLatLng(lat: number, lng: number): string | null {
  let best: CountryBox | null = null;
  let bestArea = Infinity;
  for (const box of COUNTRY_BOXES) {
    if (lat < box.south || lat > box.north || lng < box.west || lng > box.east) continue;
    const area = (box.north - box.south) * (box.east - box.west);
    if (area < bestArea) {
      best = box;
      bestArea = area;
    }
  }
  return best?.code ?? null;
}

export function mapEmojiContext(map: { countryCode?: string | null; centerLat?: number | null; centerLng?: number | null }): MapEmojiContext {
  const explicit = map.countryCode?.trim().toUpperCase() || null;
  if (explicit) return { countryCode: explicit };
  if (map.centerLat == null || map.centerLng == null) return { countryCode: null };
  return { countryCode: countryFromLatLng(map.centerLat, map.centerLng) };
}

/**
 * Pick the icon for one key in a map's country.
 * A national cuisine keeps its dish away from home. At home it becomes a more
 * specific dish when the name or tags justify one, otherwise a restaurant.
 */
export function resolveEmoji(
  key: string,
  mapContext: MapEmojiContext,
  hints?: { name?: string | null; tags?: string[] | null },
): IconChoice {
  const normalized = normalizeIcon(key) ?? (isIconName(key) ? key : null);
  const home = normalized ? CUISINE_COUNTRY[normalized] : undefined;
  if (normalized && home && mapContext.countryCode === home) {
    const dish = localDish(normalized, hints);
    if (dish) return { key: dish };
    return { key: "restaurant" };
  }
  return { key: normalized ?? "pin" };
}

export interface ResolvedSlice {
  key: string;
  weight: number;
  labelKey: string;
}

export function localizeComposition(
  composition: PlaceComposition | null,
  place: { name?: string | null; tags?: string[] | null; icon?: string | null },
  mapContext: MapEmojiContext,
): ResolvedSlice[] {
  if (!composition || composition.slices.length === 0) {
    const fallback = place.icon ? resolveEmoji(place.icon, mapContext, place) : null;
    return fallback ? [{ key: fallback.key, labelKey: place.icon ?? fallback.key, weight: 8 }] : [];
  }
  const merged = new Map<string, { weight: number; labelKey: string }>();
  for (const slice of composition.slices) {
    const choice = resolveEmoji(slice.key, mapContext, place);
    const current = merged.get(choice.key);
    if (current) current.weight += slice.weight;
    else merged.set(choice.key, { weight: slice.weight, labelKey: slice.key === choice.key ? slice.key : choice.key });
  }
  return [...merged.entries()]
    .map(([key, value]) => ({ key, weight: value.weight, labelKey: value.labelKey }))
    .sort((a, b) => b.weight - a.weight || a.key.localeCompare(b.key));
}

export function primaryIcon(slices: ResolvedSlice[], listIcon?: string | null): string {
  return slices[0]?.key ?? listIcon ?? "pin";
}

function localDish(cuisine: string, hints?: { name?: string | null; tags?: string[] | null }): string | null {
  const hintsForCuisine = DISH_HINTS[cuisine];
  if (!hintsForCuisine) return null;
  const blob = `${hints?.name ?? ""} ${(hints?.tags ?? []).join(" ")}`.toLowerCase();
  for (const [pattern, key] of hintsForCuisine) {
    if (pattern.test(blob)) return key;
  }
  return null;
}

export function slicesEqual(left: CompositionSlice[], right: CompositionSlice[]): boolean {
  if (left.length !== right.length) return false;
  return left.every((slice, index) => slice.key === right[index]?.key && slice.weight === right[index]?.weight);
}
