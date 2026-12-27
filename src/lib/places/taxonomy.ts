import { ICONS, iconLabel as catalogLabel, type IconGroup } from "@/lib/icons/catalog";

export interface PinIcon {
  id: string;
  label: string;
  group: Exclude<IconGroup, "Interface">;
}

export interface FilterTag {
  id: string;
  label: string;
  group: "Dietary" | "Food & Drink" | "Vibe & Occasion" | "Setting & Practical" | "Meal Time" | "Cuisine" | "Place Type";
}

export const PIN_ICONS: PinIcon[] = ICONS.filter((icon) => icon.picker).map((icon) => ({
  id: icon.id,
  label: icon.label,
  group: icon.group as PinIcon["group"],
}));

export const FILTER_TAGS: FilterTag[] = [
  { id: "vegan", label: "Vegan", group: "Dietary" },
  { id: "vegetarian", label: "Vegetarian", group: "Dietary" },
  { id: "gluten-free", label: "Gluten-free", group: "Dietary" },
  { id: "halal", label: "Halal", group: "Dietary" },
  { id: "pescatarian", label: "Pescatarian", group: "Dietary" },
  { id: "dairy-free", label: "Dairy-free", group: "Dietary" },
  { id: "great-cocktails", label: "Great cocktails", group: "Food & Drink" },
  { id: "wine-bar", label: "Wine bar", group: "Food & Drink" },
  { id: "natural-wine", label: "Natural wine", group: "Food & Drink" },
  { id: "craft-beer", label: "Craft beer", group: "Food & Drink" },
  { id: "steak", label: "Steak", group: "Food & Drink" },
  { id: "seafood", label: "Seafood", group: "Food & Drink" },
  { id: "specialty-coffee", label: "Specialty coffee", group: "Food & Drink" },
  { id: "brunch", label: "Brunch", group: "Food & Drink" },
  { id: "tasting-menu", label: "Tasting menu", group: "Food & Drink" },
  { id: "small-plates", label: "Small plates", group: "Food & Drink" },
  { id: "late-night-food", label: "Late-night food", group: "Food & Drink" },
  { id: "bakery", label: "Bakery", group: "Food & Drink" },
  { id: "date-night", label: "Date night", group: "Vibe & Occasion" },
  { id: "lively", label: "Lively", group: "Vibe & Occasion" },
  { id: "quiet-intimate", label: "Quiet & intimate", group: "Vibe & Occasion" },
  { id: "hidden-gem", label: "Hidden gem", group: "Vibe & Occasion" },
  { id: "group-friendly", label: "Group-friendly", group: "Vibe & Occasion" },
  { id: "solo-friendly", label: "Solo-friendly", group: "Vibe & Occasion" },
  { id: "local-favourite", label: "Local favourite", group: "Vibe & Occasion" },
  { id: "iconic", label: "Iconic", group: "Vibe & Occasion" },
  { id: "outdoor-seating", label: "Outdoor seating", group: "Setting & Practical" },
  { id: "rooftop", label: "Rooftop", group: "Setting & Practical" },
  { id: "dog-friendly", label: "Dog-friendly", group: "Setting & Practical" },
  { id: "walk-in-friendly", label: "Walk-in friendly", group: "Setting & Practical" },
  { id: "booking-needed", label: "Booking needed", group: "Setting & Practical" },
  { id: "kid-friendly", label: "Kid-friendly", group: "Setting & Practical" },
  { id: "good-for-work", label: "Good for work", group: "Setting & Practical" },
  { id: "breakfast", label: "Breakfast", group: "Meal Time" },
  { id: "lunch", label: "Lunch", group: "Meal Time" },
  { id: "dinner", label: "Dinner", group: "Meal Time" },
  { id: "drinks", label: "Drinks", group: "Meal Time" },
  { id: "late-night", label: "Late night", group: "Meal Time" },
  { id: "mexican", label: "Mexican", group: "Cuisine" },
  { id: "italian", label: "Italian", group: "Cuisine" },
  { id: "japanese", label: "Japanese", group: "Cuisine" },
  { id: "indian", label: "Indian", group: "Cuisine" },
  { id: "thai", label: "Thai", group: "Cuisine" },
  { id: "spanish", label: "Spanish", group: "Cuisine" },
  { id: "french", label: "French", group: "Cuisine" },
  { id: "greek", label: "Greek", group: "Cuisine" },
  { id: "korean", label: "Korean", group: "Cuisine" },
  { id: "chinese", label: "Chinese", group: "Cuisine" },
  { id: "vietnamese", label: "Vietnamese", group: "Cuisine" },
  { id: "middle-eastern", label: "Middle Eastern", group: "Cuisine" },
  { id: "turkish", label: "Turkish", group: "Cuisine" },
  { id: "scottish", label: "Scottish", group: "Cuisine" },
  { id: "british", label: "British", group: "Cuisine" },
  { id: "american", label: "American", group: "Cuisine" },
  { id: "peruvian", label: "Peruvian", group: "Cuisine" },
  { id: "portuguese", label: "Portuguese", group: "Cuisine" },
  { id: "restaurant", label: "Restaurant", group: "Place Type" },
  { id: "bar", label: "Bar", group: "Place Type" },
  { id: "cafe", label: "Cafe", group: "Place Type" },
  { id: "pub", label: "Pub", group: "Place Type" },
];

export const TAG_GROUPS = ["Dietary", "Food & Drink", "Vibe & Occasion", "Setting & Practical", "Meal Time", "Cuisine", "Place Type"] as const;

export const ICON_GROUPS = ["Food", "Drinks", "Places & Activities", "Stay & Practical", "Cuisine", "Occasion"] as const;

const iconById = new Map(PIN_ICONS.map((icon) => [icon.id, icon]));
const tagById = new Map(FILTER_TAGS.map((tag) => [tag.id, tag]));

export function normalizeTagSlug(value: string): string | null {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || null;
}

export function normalizeTags(tags: readonly string[] | undefined, max = 16): string[] {
  const chosen: string[] = [];
  for (const tag of tags ?? []) {
    const slug = normalizeTagSlug(tag);
    if (!slug || chosen.includes(slug)) continue;
    chosen.push(slug);
    if (chosen.length >= max) break;
  }
  return chosen;
}

export function normalizeIcon(value: string | null | undefined): string | null {
  if (value == null) return null;
  const slug = normalizeTagSlug(value);
  if (!slug || !iconById.has(slug)) return null;
  return slug;
}

export function tagLabel(id: string): string {
  if (id.startsWith("for-") && id.length > 4) {
    const name = id
      .slice(4)
      .replace(/-/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());
    return `For ${name}`;
  }
  return tagById.get(id)?.label ?? id.replace(/-/g, " ");
}

export function forMemberTags(names: readonly string[] | undefined): string[] {
  const tags: string[] = [];
  for (const name of names ?? []) {
    const slug = normalizeTagSlug(name.replace(/^for-/i, ""));
    if (!slug) continue;
    const tag = `for-${slug}`;
    if (tags.includes(tag)) continue;
    tags.push(tag);
    if (tags.length >= 4) break;
  }
  return tags;
}

/** Filter tags stay within the usual 16. "For {name}" tags sit beside them and do not use those slots. */
export function mergePlaceTags(tags: readonly string[] | undefined, forMembers?: readonly string[]): string[] {
  const base = normalizeTags((tags ?? []).filter((tag) => !(normalizeTagSlug(tag) ?? "").startsWith("for-")));
  if (forMembers !== undefined) return [...base, ...forMemberTags(forMembers)];
  const embedded = (tags ?? [])
    .map((tag) => normalizeTagSlug(tag))
    .filter((tag): tag is string => Boolean(tag?.startsWith("for-")))
    .map((tag) => tag.slice(4));
  return [...base, ...forMemberTags(embedded)];
}

export function forMembersFromTags(tags: readonly string[] | undefined): string[] {
  return (tags ?? [])
    .filter((tag) => tag.startsWith("for-") && tag.length > 4)
    .map((tag) =>
      tag
        .slice(4)
        .replace(/-/g, " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()),
    );
}

export function iconLabel(id: string | null | undefined): string {
  return catalogLabel(id);
}

export function toPriceLevel(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 4) return value;
  if (typeof value !== "string") return null;
  const key = value.trim();
  const named: Record<string, number> = {
    PRICE_LEVEL_INEXPENSIVE: 1,
    $: 1,
    "£": 1,
    "1": 1,
    PRICE_LEVEL_MODERATE: 2,
    $$: 2,
    "££": 2,
    "2": 2,
    PRICE_LEVEL_EXPENSIVE: 3,
    $$$: 3,
    "£££": 3,
    "3": 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
    $$$$: 4,
    "££££": 4,
    "4": 4,
  };
  return named[key] ?? null;
}

export function priceMarks(level: number | null): string | null {
  if (level == null || level < 1 || level > 4) return null;
  return "£".repeat(level);
}

export const QUICK_FILTERS = [
  { label: "Cocktails", tag: "great-cocktails" },
  { label: "Wine Bar", tag: "wine-bar" },
  { label: "Vegan", tag: "vegan" },
  { label: "Steak", tag: "steak" },
  { label: "Outdoor", tag: "outdoor-seating" },
] as const;
