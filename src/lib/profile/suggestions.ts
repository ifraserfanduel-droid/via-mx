import type { PlaceRecord, TasteProfile } from "@/lib/domain/types";

/** Visits needed before a pattern is worth mentioning. */
const ENOUGH = 3;
const MOST = 2;

type VibeField = "foodVibe" | "drinkVibe" | "interests";

const TOOL_FIELD = { foodVibe: "food_vibe", drinkVibe: "drink_vibe", interests: "interests" } as const;

/** Diet, dealbreakers and budget are left out on purpose: a visit does not prove any of them. */
const SIGNS: { field: VibeField; value: string; slugs: readonly string[] }[] = [
  { field: "foodVibe", value: "Neighborhood gems", slugs: ["hidden-gem", "local-favourite"] },
  { field: "foodVibe", value: "Fine dining", slugs: ["fine-dining", "tasting-menu"] },
  { field: "foodVibe", value: "Street food", slugs: ["street-food"] },
  { field: "foodVibe", value: "Brunch & bakeries", slugs: ["brunch", "bakery"] },
  { field: "foodVibe", value: "Late-night eats", slugs: ["late-night-food"] },
  { field: "drinkVibe", value: "Craft cocktails", slugs: ["great-cocktails", "cocktail-bar"] },
  { field: "drinkVibe", value: "Mezcal & agave", slugs: ["mezcal"] },
  { field: "drinkVibe", value: "Wine bars", slugs: ["wine-bar", "natural-wine"] },
  { field: "drinkVibe", value: "Specialty coffee", slugs: ["specialty-coffee", "coffee"] },
  { field: "drinkVibe", value: "Pubs & craft beer", slugs: ["pub", "craft-beer", "whisky"] },
  { field: "interests", value: "Beaches", slugs: ["beach"] },
  { field: "interests", value: "Culture", slugs: ["museum", "gallery", "theatre", "landmark"] },
  { field: "interests", value: "Nightlife", slugs: ["nightlife", "live-music"] },
  { field: "interests", value: "Nature", slugs: ["park", "mountain", "garden", "viewpoint", "boot"] },
  { field: "interests", value: "Shopping", slugs: ["shopping", "market"] },
  { field: "interests", value: "Wellness", slugs: ["spa", "sauna"] },
];

export type TasteSuggestion = {
  id: string;
  because: string;
  /** Arguments for update_user_profile. Holds the whole list, because that tool replaces it. */
  if_yes: Record<string, string[]>;
  if_no: { declined_suggestions: string[] };
};

/** Tastes the traveler's own visits point to that their profile does not have yet. */
export function suggestTaste(
  visited: readonly Pick<PlaceRecord, "name" | "tags" | "icon">[],
  taste: TasteProfile,
): TasteSuggestion[] {
  return SIGNS.flatMap(({ field, value, slugs }) => {
    const id = `${field}:${value}`;
    if (taste[field].includes(value) || taste.declinedSuggestions?.includes(id)) return [];
    const names = [...new Set(visited.filter((place) => [place.icon, ...place.tags].some((slug) => slug && slugs.includes(slug))).map((place) => place.name))];
    if (names.length < ENOUGH) return [];
    return [{ id, count: names.length, because: `Visited ${names.length} places like this, such as ${names.slice(0, 3).join(", ")}.`, field, value }];
  })
    .sort((a, b) => b.count - a.count)
    .slice(0, MOST)
    .map(({ id, because, field, value }) => ({
      id,
      because,
      if_yes: { [TOOL_FIELD[field]]: [...taste[field], value] },
      if_no: { declined_suggestions: [id] },
    }));
}
