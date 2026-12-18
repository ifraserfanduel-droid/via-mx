import type { TripType } from "../domain/types";

export const TRIP_TYPE_CARDS: { id: TripType; label: string; icon: string; hint: string }[] = [
  { id: "city", label: "City Break", icon: "city", hint: "Landmarks, museums, neighbourhoods" },
  { id: "beach", label: "Beach & Sun", icon: "beach", hint: "Coves, swims, beach clubs" },
  { id: "multi-stop", label: "Multi-Stop", icon: "route", hint: "More than one city on the way" },
  { id: "food-wine", label: "Food & Wine", icon: "wine-bar", hint: "Markets, kitchens, and a good glass" },
  { id: "family", label: "Family Trip", icon: "family", hint: "Places kids and parents both like" },
  { id: "adventure", label: "Adventure & Nature", icon: "mountain", hint: "Trails, views, the outdoors" },
  { id: "weekend", label: "Weekend Getaway", icon: "weekend", hint: "A short trip with a light pace" },
];

export function tripTypeEmoji(type: TripType | undefined): string {
  return TRIP_TYPE_CARDS.find((card) => card.id === type)?.icon ?? "luggage";
}

export function routeTitle(names: string[]): string {
  const clean = names.map((name) => name.trim()).filter(Boolean);
  if (clean.length === 0) return "Trip";
  if (clean.length === 1) return clean[0].slice(0, 80);
  const joined = clean.join(" → ");
  if (joined.length <= 80) return joined;
  return `${clean[0]} → ${clean[clean.length - 1]}`.slice(0, 80);
}