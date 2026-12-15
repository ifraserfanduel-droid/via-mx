import { normalizeIcon, normalizeTags } from "@/lib/places/taxonomy";

export type CompositionSource = "default" | "ai" | "user";

export interface CompositionSlice {
  key: string;
  weight: number;
}

export interface PlaceServiceSignals {
  primaryType?: string | null;
  types?: string[];
  servesBeer?: boolean;
  servesWine?: boolean;
  servesBreakfast?: boolean;
  servesLunch?: boolean;
  servesDinner?: boolean;
  servesBrunch?: boolean;
  servesVegetarianFood?: boolean;
  servesCocktails?: boolean;
}

export interface PlaceComposition {
  slices: CompositionSlice[];
  source: CompositionSource;
  /** Why an AI or a person chose these slices. */
  note?: string;
  signals?: PlaceServiceSignals;
}

export interface CompositionInput {
  name?: string | null;
  icon?: string | null;
  tags?: string[] | null;
  notes?: string | null;
  signals?: PlaceServiceSignals | null;
}

const DRINK_KEYS = new Set(["pub", "wine-bar", "cocktail-bar", "coffee"]);
const OPTION_PHRASE = /vegan options|vegan menu|plant-based|plant based/i;
const FULL_PHRASE = /fully vegan|100% vegan|entirely vegan|all[- ]vegan|vegan only|exclusively vegan|completely vegan/i;

/** Freeform tags AI and people often type instead of the canonical filter ids. */
const TAG_SYNONYMS: Record<string, string> = {
  cocktails: "great-cocktails",
  "craft-cocktails": "great-cocktails",
  "beer-bar": "pub",
  taproom: "pub",
  brewery: "pub",
  "neighbourhood-bar": "pub",
  "neighborhood-bar": "pub",
};

const TYPE_TO_KEY: Record<string, string> = {
  brewery: "pub",
  bar: "pub",
  pub: "pub",
  wine_bar: "wine-bar",
  cafe: "coffee",
  coffee_shop: "coffee",
  bakery: "bakery",
  mexican_restaurant: "mexican",
  italian_restaurant: "italian",
  japanese_restaurant: "japanese",
  indian_restaurant: "indian",
  thai_restaurant: "thai",
  spanish_restaurant: "spanish",
  french_restaurant: "french",
  greek_restaurant: "greek",
  korean_restaurant: "korean",
  chinese_restaurant: "chinese",
  vietnamese_restaurant: "vietnamese",
  middle_eastern_restaurant: "middle-eastern",
  turkish_restaurant: "turkish",
  american_restaurant: "american",
  brazilian_restaurant: "restaurant",
  seafood_restaurant: "seafood",
  steak_house: "steak",
  vegan_restaurant: "vegan",
  vegetarian_restaurant: "vegan",
  pizza_restaurant: "pizza",
  ramen_restaurant: "ramen",
  sushi_restaurant: "japanese",
  restaurant: "restaurant",
  meal_takeaway: "restaurant",
  museum: "museum",
  park: "park",
  lodging: "hotel",
  hotel: "hotel",
};

const NAME_RULES: [RegExp, string][] = [
  [/taproom|brewery|brewpub|\bbeer\b|moonwake|newbarns|campervan|\bnobles\b/, "pub"],
  [/wine\s*bar/, "wine-bar"],
  [/cocktail/, "cocktail-bar"],
  [/taqueria|\btacos?\b|burrito/, "mexican"],
  [/pizzeria|\bpizza\b/, "pizza"],
  [/ramen/, "ramen"],
  [/sushi/, "japanese"],
  [/\bpub\b/, "pub"],
  [/bakery|patisserie/, "bakery"],
  [/\bcafe\b|coffee/, "coffee"],
];

const TAG_PRIORITY = [
  "mexican",
  "italian",
  "japanese",
  "indian",
  "thai",
  "spanish",
  "french",
  "greek",
  "korean",
  "chinese",
  "vietnamese",
  "middle-eastern",
  "turkish",
  "scottish",
  "british",
  "american",
  "peruvian",
  "portuguese",
  "vegan",
  "pub",
  "craft-beer",
  "wine-bar",
  "great-cocktails",
  "steak",
  "seafood",
  "specialty-coffee",
  "bakery",
  "coffee",
  "restaurant",
] as const;

const TAG_KEY: Record<string, string> = {
  "craft-beer": "pub",
  "great-cocktails": "cocktail-bar",
  "specialty-coffee": "coffee",
  "wine-bar": "wine-bar",
};

export function isKnownIcon(key: string): boolean {
  return normalizeIcon(key) != null;
}

/** The same primary icon the pin pie would choose from a name, Google type, or tags. */
export function suggestedIcon(input: CompositionInput): string | null {
  return primaryKey(input, expandTags(normalizeTags(input.tags ?? [])));
}

export function parseComposition(value: unknown): PlaceComposition | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as { slices?: unknown; source?: unknown; note?: unknown; signals?: unknown };
  const slices = normalizeSlices(record.slices);
  if (!slices) return null;
  const source = record.source === "ai" || record.source === "user" || record.source === "default" ? record.source : "default";
  const note = typeof record.note === "string" && record.note.trim() ? record.note.trim().slice(0, 240) : undefined;
  const signals = parseSignals(record.signals);
  return { slices, source, ...(note ? { note } : {}), ...(signals ? { signals } : {}) };
}

export function validateCompositionSlices(value: unknown): CompositionSlice[] {
  const slices = normalizeSlices(value);
  if (!slices) {
    throw new Error("Composition needs 1–3 slices whose weights are eighths and add up to 8.");
  }
  return slices;
}

function expandTags(tags: Iterable<string>): Set<string> {
  const expanded = new Set<string>();
  for (const tag of tags) {
    expanded.add(tag);
    const synonym = TAG_SYNONYMS[tag];
    if (synonym) expanded.add(synonym);
  }
  return expanded;
}

/** Deterministic pin mix from tags, the place name, and Places (New) food signals. */
export function defaultComposition(input: CompositionInput): PlaceComposition | null {
  const tags = expandTags(normalizeTags(input.tags ?? []));
  const signals = input.signals ?? {};
  const primary = primaryKey(input, tags);
  if (!primary) return null;

  const weights = new Map<string, number>([[primary, 8]]);
  const meal =
    Boolean(signals.servesLunch || signals.servesDinner || signals.servesBrunch || signals.servesBreakfast) ||
    tags.has("lunch") ||
    tags.has("dinner") ||
    tags.has("brunch") ||
    tags.has("breakfast") ||
    tags.has("restaurant");

  if (DRINK_KEYS.has(primary) && meal) give(weights, primary, "restaurant", 1);

  const cuisine = cuisineKey(primary, tags);
  const degree = veganDegree({ ...input, tags: [...tags], signals });
  if (degree || primary === "vegan") {
    const share = degree === "full" || primary === "vegan" ? 4 : 2;
    if (cuisine && cuisine !== "vegan" && cuisine !== primary && primary === "vegan") {
      weights.clear();
      weights.set("vegan", share);
      weights.set(cuisine, 8 - share);
    } else if (cuisine && cuisine !== primary) {
      give(weights, primary, "vegan", share);
    } else if (primary !== "vegan") {
      give(weights, primary, "vegan", share);
    }
  }

  const wantsCocktail = tags.has("great-cocktails") || Boolean(signals.servesCocktails);
  if (wantsCocktail && primary !== "cocktail-bar" && !weights.has("cocktail-bar") && weights.size < 3 && donorAtLeast(weights, 6)) {
    give(weights, largestKey(weights), "cocktail-bar", 2);
  }

  if (signals.servesBeer && primary !== "pub" && !weights.has("pub") && !DRINK_KEYS.has(primary) && weights.size < 3 && donorAtLeast(weights, 5)) {
    give(weights, largestKey(weights), "pub", 1);
  }
  const wineWeight = tags.has("wine-bar") ? 2 : 1;
  if ((signals.servesWine || tags.has("wine-bar")) && primary !== "wine-bar" && !weights.has("wine-bar") && weights.size < 3 && donorAtLeast(weights, wineWeight + 4)) {
    give(weights, largestKey(weights), "wine-bar", wineWeight);
  }

  const slices = pack(weights);
  if (!slices) return null;
  return { slices, source: "default", ...(input.signals ? { signals: input.signals } : {}) };
}

export function effectiveComposition(place: {
  name?: string | null;
  icon?: string | null;
  tags?: string[] | null;
  researchNotes?: string | null;
  personalNotes?: string | null;
  composition?: PlaceComposition | null;
}): PlaceComposition | null {
  const stored = place.composition;
  if (stored && (stored.source === "ai" || stored.source === "user")) return stored;
  const notes = [place.researchNotes, place.personalNotes].filter((note) => note?.trim()).join("\n");
  return (
    defaultComposition({
      name: place.name,
      icon: place.icon,
      tags: place.tags,
      notes,
      signals: stored?.signals,
    }) ?? (stored?.source === "default" ? stored : null)
  );
}

/** Vegan options are a quarter of the pin. A dedicated vegan place is half when it also has a cuisine.
 * Vegetarian-only signals stay off the pin: the vegan glyph means plant-based / vegan, not "has a veggie dish". */
export function veganDegree(input: CompositionInput): "full" | "options" | null {
  const tags = new Set(normalizeTags(input.tags ?? []));
  const notes = input.notes ?? "";
  const name = input.name ?? "";
  const types = new Set(
    [input.signals?.primaryType, ...(input.signals?.types ?? []), ...tags]
      .filter((item): item is string => Boolean(item))
      .map((item) => item.toLowerCase().replace(/-/g, "_")),
  );
  const full =
    types.has("vegan_restaurant") ||
    FULL_PHRASE.test(notes) ||
    FULL_PHRASE.test(name) ||
    (/\bvegan\b/i.test(name) && !OPTION_PHRASE.test(name));
  if (full) return "full";
  if (tags.has("vegan") || tags.has("vegan-options") || OPTION_PHRASE.test(notes) || OPTION_PHRASE.test(name)) {
    return "options";
  }
  return null;
}

function donorAtLeast(weights: Map<string, number>, amount: number): boolean {
  return (weights.get(largestKey(weights)) ?? 0) >= amount;
}

export function tagsFromSignals(signals: PlaceServiceSignals | null | undefined): string[] {
  if (!signals) return [];
  const tags: string[] = [...dietaryTagsFromSignals(signals)];
  if (signals.servesBreakfast) tags.push("breakfast");
  if (signals.servesBrunch) tags.push("brunch");
  if (signals.servesLunch) tags.push("lunch");
  if (signals.servesDinner) tags.push("dinner");
  if (signals.servesCocktails) tags.push("great-cocktails");
  if (signals.servesBeer) tags.push("craft-beer");
  // servesWine is common on restaurants that pour wine; it is not a wine-bar place type.
  return tags;
}

export function dietaryTagsFromSignals(signals: PlaceServiceSignals | null | undefined): string[] {
  if (!signals) return [];
  const types = [signals.primaryType, ...(signals.types ?? [])]
    .filter((item): item is string => Boolean(item))
    .map((item) => item.toLowerCase().replace(/-/g, "_"));
  if (types.includes("vegan_restaurant")) return ["vegan"];
  if (types.includes("vegetarian_restaurant")) return ["vegetarian-options"];
  if (signals.servesVegetarianFood) return ["vegetarian-options"];
  return [];
}

export function dietaryTagsFromNotes(...notes: Array<string | null | undefined>): string[] {
  const text = notes.filter((note) => note?.trim()).join("\n");
  if (!text) return [];
  if (FULL_PHRASE.test(text)) return ["vegan"];
  if (OPTION_PHRASE.test(text)) return ["vegan-options"];
  return [];
}

export function derivedDietaryTags(place: {
  tags?: string[] | null;
  researchNotes?: string | null;
  personalNotes?: string | null;
  composition?: PlaceComposition | null;
}): string[] {
  const typeTags = (place.tags ?? []).flatMap((tag) => {
    const slug = tag.toLowerCase().replace(/-/g, "_");
    if (slug === "vegan_restaurant") return ["vegan"];
    if (slug === "vegetarian_restaurant") return ["vegetarian-options"];
    return [];
  });
  return normalizeTags([
    ...dietaryTagsFromSignals(place.composition?.signals),
    ...dietaryTagsFromNotes(place.researchNotes, place.personalNotes),
    ...typeTags,
  ]);
}

export function bumpSlice(slices: CompositionSlice[], key: string, delta: 1 | -1): CompositionSlice[] {
  const next = slices.map((slice) => ({ ...slice }));
  const index = next.findIndex((slice) => slice.key === key);
  if (index < 0) return slices;
  if (delta > 0) {
    const donor = fattest(next, key);
    if (!donor || donor.weight <= 1) return slices;
    donor.weight -= 1;
    next[index].weight += 1;
    return next;
  }
  if (next[index].weight > 1) {
    const donor = fattest(next, key);
    if (!donor) return slices;
    next[index].weight -= 1;
    donor.weight += 1;
    return next;
  }
  if (next.length < 2) return slices;
  const removed = next.splice(index, 1)[0];
  const donor = fattest(next);
  if (!donor || !removed) return slices;
  donor.weight += removed.weight;
  return next;
}

export function addSlice(slices: CompositionSlice[], key: string): CompositionSlice[] {
  const icon = normalizeIcon(key);
  if (!icon || slices.some((slice) => slice.key === icon) || slices.length >= 3) return slices;
  if (slices.length === 0) return [{ key: icon, weight: 8 }];
  const next = slices.map((slice) => ({ ...slice }));
  const donor = fattest(next);
  if (!donor || donor.weight < 2) return slices;
  const take = donor.weight >= 3 ? 2 : 1;
  donor.weight -= take;
  next.push({ key: icon, weight: take });
  return next;
}

function fattest(slices: CompositionSlice[], except?: string): CompositionSlice | undefined {
  return slices
    .filter((slice) => slice.key !== except)
    .sort((a, b) => b.weight - a.weight)[0];
}

function primaryKey(input: CompositionInput, tags: Set<string>): string | null {
  const icon = normalizeIcon(input.icon);
  if (icon) return icon;
  const types = [input.signals?.primaryType, ...(input.signals?.types ?? [])].filter((type): type is string => Boolean(type));
  for (const type of types) {
    const key = TYPE_TO_KEY[type.toLowerCase()];
    if (key) return key;
  }
  const name = (input.name ?? "").toLowerCase();
  for (const [pattern, key] of NAME_RULES) {
    if (pattern.test(name)) return key;
  }
  const known = expandTags(tags);
  for (const tag of TAG_PRIORITY) {
    if (!known.has(tag)) continue;
    const key = TAG_KEY[tag] ?? tag;
    if (isKnownIcon(key)) return key;
  }
  return null;
}

function cuisineKey(primary: string, tags: Set<string>): string | null {
  if (isCuisine(primary)) return primary;
  for (const tag of tags) {
    if (isCuisine(tag)) return tag;
  }
  return null;
}

function isCuisine(key: string): boolean {
  return (
    key === "mexican" ||
    key === "italian" ||
    key === "japanese" ||
    key === "indian" ||
    key === "thai" ||
    key === "spanish" ||
    key === "french" ||
    key === "greek" ||
    key === "korean" ||
    key === "chinese" ||
    key === "vietnamese" ||
    key === "middle-eastern" ||
    key === "turkish" ||
    key === "scottish" ||
    key === "british" ||
    key === "american" ||
    key === "peruvian" ||
    key === "portuguese"
  );
}

function give(weights: Map<string, number>, from: string, to: string, amount: number) {
  if (from === to || amount < 1) return;
  const available = (weights.get(from) ?? 0) - 1;
  const move = Math.min(amount, available);
  if (move < 1) return;
  weights.set(from, (weights.get(from) ?? 0) - move);
  weights.set(to, (weights.get(to) ?? 0) + move);
}

function largestKey(weights: Map<string, number>): string {
  let best = "";
  let weight = -1;
  for (const [key, value] of weights) {
    if (value > weight) {
      best = key;
      weight = value;
    }
  }
  return best;
}

function pack(weights: Map<string, number>): CompositionSlice[] | null {
  const ranked = [...weights.entries()]
    .filter(([, weight]) => weight > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const kept = ranked.slice(0, 3);
  const dropped = ranked.slice(3).reduce((sum, [, weight]) => sum + weight, 0);
  if (kept.length === 0) return null;
  kept[0][1] += dropped;
  const slices = kept.map(([key, weight]) => ({ key, weight }));
  return normalizeSlices(slices);
}

function normalizeSlices(value: unknown): CompositionSlice[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 3) return null;
  const merged = new Map<string, number>();
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const key = normalizeIcon(String((item as { key?: unknown }).key ?? ""));
    const weight = (item as { weight?: unknown }).weight;
    if (!key || typeof weight !== "number" || !Number.isInteger(weight) || weight < 1 || weight > 8) return null;
    merged.set(key, (merged.get(key) ?? 0) + weight);
  }
  const slices = [...merged.entries()].map(([key, weight]) => ({ key, weight }));
  if (slices.length < 1 || slices.length > 3) return null;
  const total = slices.reduce((sum, slice) => sum + slice.weight, 0);
  if (total !== 8) return null;
  return slices;
}

function parseSignals(value: unknown): PlaceServiceSignals | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const flag = (key: string) => (record[key] === true ? true : undefined);
  const types = Array.isArray(record.types) ? record.types.filter((item): item is string => typeof item === "string") : undefined;
  const signals: PlaceServiceSignals = {
    primaryType: typeof record.primaryType === "string" ? record.primaryType : undefined,
    types,
    servesBeer: flag("servesBeer"),
    servesWine: flag("servesWine"),
    servesBreakfast: flag("servesBreakfast"),
    servesLunch: flag("servesLunch"),
    servesDinner: flag("servesDinner"),
    servesBrunch: flag("servesBrunch"),
    servesVegetarianFood: flag("servesVegetarianFood"),
    servesCocktails: flag("servesCocktails"),
  };
  return signals;
}
