export const ICON_FAMILIES = {
  meal: { ink: "#C8452D", wash: "#F8E4D4" },
  drink: { ink: "#A33B5A", wash: "#F8E3EC" },
  plant: { ink: "#2E8B57", wash: "#E4F3E9" },
  sea: { ink: "#2E86AB", wash: "#E3F3F8" },
  cup: { ink: "#8A5A32", wash: "#F6EDE3" },
  place: { ink: "#1F4E8C", wash: "#E7EEF6" },
  stay: { ink: "#3E5C78", wash: "#E8EEF2" },
  gold: { ink: "#C4922A", wash: "#FBF3DC" },
  night: { ink: "#5C4A8A", wash: "#EEE8F6" },
} as const;

export type IconFamily = keyof typeof ICON_FAMILIES;

export type IconGroup = "Food" | "Drinks" | "Places & Activities" | "Stay & Practical" | "Cuisine" | "Occasion" | "Interface";

export interface IconDef {
  id: string;
  label: string;
  group: IconGroup;
  family: IconFamily;
  /** Offered when picking a place or list icon. */
  picker: boolean;
}

export const ICONS = [
  { id: "restaurant", label: "Restaurant", group: "Food", family: "meal", picker: true },
  { id: "fine-dining", label: "Fine dining", group: "Food", family: "gold", picker: true },
  { id: "steak", label: "Steak", group: "Food", family: "meal", picker: true },
  { id: "vegan", label: "Vegan", group: "Food", family: "plant", picker: true },
  { id: "seafood", label: "Seafood", group: "Food", family: "sea", picker: true },
  { id: "pizza", label: "Pizza", group: "Food", family: "meal", picker: true },
  { id: "ramen", label: "Ramen", group: "Food", family: "meal", picker: true },
  { id: "tacos", label: "Tacos", group: "Food", family: "meal", picker: true },
  { id: "brunch", label: "Brunch", group: "Food", family: "meal", picker: true },
  { id: "bakery", label: "Bakery", group: "Food", family: "cup", picker: true },
  { id: "dessert", label: "Dessert", group: "Food", family: "meal", picker: true },
  { id: "street-food", label: "Street food", group: "Food", family: "meal", picker: true },
  { id: "burger", label: "Burger", group: "Food", family: "meal", picker: true },
  { id: "cocktail-bar", label: "Cocktail bar", group: "Drinks", family: "drink", picker: true },
  { id: "wine-bar", label: "Wine bar", group: "Drinks", family: "drink", picker: true },
  { id: "pub", label: "Pub", group: "Drinks", family: "drink", picker: true },
  { id: "coffee", label: "Coffee", group: "Drinks", family: "cup", picker: true },
  { id: "mezcal", label: "Mezcal", group: "Drinks", family: "drink", picker: true },
  { id: "rooftop", label: "Rooftop", group: "Drinks", family: "night", picker: true },
  { id: "nightlife", label: "Nightlife", group: "Drinks", family: "night", picker: true },
  { id: "whisky", label: "Whisky", group: "Drinks", family: "drink", picker: true },
  { id: "beach", label: "Beach", group: "Places & Activities", family: "sea", picker: true },
  { id: "park", label: "Park", group: "Places & Activities", family: "plant", picker: true },
  { id: "viewpoint", label: "Viewpoint", group: "Places & Activities", family: "gold", picker: true },
  { id: "museum", label: "Museum", group: "Places & Activities", family: "place", picker: true },
  { id: "shopping", label: "Shopping", group: "Places & Activities", family: "place", picker: true },
  { id: "spa", label: "Spa", group: "Places & Activities", family: "place", picker: true },
  { id: "activity", label: "Activity", group: "Places & Activities", family: "place", picker: true },
  { id: "hidden-gem", label: "Hidden gem", group: "Places & Activities", family: "gold", picker: true },
  { id: "book", label: "Bookshop", group: "Places & Activities", family: "place", picker: true },
  { id: "boot", label: "Walk", group: "Places & Activities", family: "place", picker: true },
  { id: "mountain", label: "Mountain", group: "Places & Activities", family: "place", picker: true },
  { id: "landmark", label: "Landmark", group: "Places & Activities", family: "place", picker: true },
  { id: "gallery", label: "Art gallery", group: "Places & Activities", family: "gold", picker: true },
  { id: "theatre", label: "Theatre", group: "Places & Activities", family: "night", picker: true },
  { id: "cinema", label: "Cinema", group: "Places & Activities", family: "night", picker: true },
  { id: "live-music", label: "Live music", group: "Places & Activities", family: "night", picker: true },
  { id: "church", label: "Church", group: "Places & Activities", family: "place", picker: true },
  { id: "science", label: "Science centre", group: "Places & Activities", family: "place", picker: true },
  { id: "festival", label: "Festival", group: "Places & Activities", family: "gold", picker: true },
  { id: "swimming", label: "Swimming", group: "Places & Activities", family: "sea", picker: true },
  { id: "sports", label: "Sports", group: "Places & Activities", family: "plant", picker: true },
  { id: "cycling", label: "Cycling", group: "Places & Activities", family: "plant", picker: true },
  { id: "boat", label: "Boat trip", group: "Places & Activities", family: "sea", picker: true },
  { id: "garden", label: "Garden", group: "Places & Activities", family: "plant", picker: true },
  { id: "sauna", label: "Sauna", group: "Places & Activities", family: "meal", picker: true },
  { id: "playground", label: "Playground", group: "Places & Activities", family: "gold", picker: true },
  { id: "animals", label: "Animals", group: "Places & Activities", family: "gold", picker: true },
  { id: "aquarium", label: "Aquarium", group: "Places & Activities", family: "sea", picker: true },
  { id: "theme-park", label: "Theme park", group: "Places & Activities", family: "night", picker: true },
  { id: "arcade", label: "Arcade", group: "Places & Activities", family: "night", picker: true },
  { id: "workshop", label: "Workshop", group: "Places & Activities", family: "cup", picker: true },
  { id: "market", label: "Market", group: "Places & Activities", family: "cup", picker: true },
  { id: "hotel", label: "Hotel", group: "Stay & Practical", family: "stay", picker: true },
  { id: "transit", label: "Transit", group: "Stay & Practical", family: "place", picker: true },
  { id: "mexican", label: "Mexican", group: "Cuisine", family: "meal", picker: true },
  { id: "italian", label: "Italian", group: "Cuisine", family: "meal", picker: true },
  { id: "japanese", label: "Japanese", group: "Cuisine", family: "meal", picker: true },
  { id: "indian", label: "Indian", group: "Cuisine", family: "meal", picker: true },
  { id: "thai", label: "Thai", group: "Cuisine", family: "meal", picker: true },
  { id: "spanish", label: "Spanish", group: "Cuisine", family: "meal", picker: true },
  { id: "french", label: "French", group: "Cuisine", family: "meal", picker: true },
  { id: "greek", label: "Greek", group: "Cuisine", family: "meal", picker: true },
  { id: "korean", label: "Korean", group: "Cuisine", family: "meal", picker: true },
  { id: "chinese", label: "Chinese", group: "Cuisine", family: "meal", picker: true },
  { id: "vietnamese", label: "Vietnamese", group: "Cuisine", family: "meal", picker: true },
  { id: "middle-eastern", label: "Middle Eastern", group: "Cuisine", family: "meal", picker: true },
  { id: "turkish", label: "Turkish", group: "Cuisine", family: "meal", picker: true },
  { id: "scottish", label: "Scottish", group: "Cuisine", family: "plant", picker: true },
  { id: "british", label: "British", group: "Cuisine", family: "cup", picker: true },
  { id: "american", label: "American", group: "Cuisine", family: "meal", picker: true },
  { id: "peruvian", label: "Peruvian", group: "Cuisine", family: "sea", picker: true },
  { id: "portuguese", label: "Portuguese", group: "Cuisine", family: "meal", picker: true },
  { id: "family", label: "Kids & family", group: "Occasion", family: "gold", picker: true },
  { id: "candle", label: "Date night", group: "Occasion", family: "gold", picker: true },
  { id: "rain", label: "Rainy day", group: "Occasion", family: "sea", picker: true },
  { id: "dog-friendly", label: "Dog-friendly", group: "Occasion", family: "cup", picker: true },
  { id: "budget", label: "Free or cheap", group: "Occasion", family: "plant", picker: true },
  { id: "sunset", label: "Sunset", group: "Occasion", family: "gold", picker: true },
  { id: "ai", label: "AI", group: "Interface", family: "gold", picker: false },
  { id: "plane", label: "Arrival", group: "Interface", family: "place", picker: false },
  { id: "home", label: "Home", group: "Interface", family: "stay", picker: false },
  { id: "pin", label: "Place", group: "Interface", family: "place", picker: false },
  { id: "check", label: "Visited", group: "Interface", family: "place", picker: false },
  { id: "city", label: "City", group: "Interface", family: "place", picker: false },
  { id: "route", label: "Route", group: "Interface", family: "place", picker: false },
  { id: "luggage", label: "Trip", group: "Interface", family: "stay", picker: false },
  { id: "weekend", label: "Weekend", group: "Interface", family: "gold", picker: false },
  { id: "wave", label: "Coast", group: "Interface", family: "sea", picker: false },
  { id: "neighborhood", label: "Neighborhood", group: "Interface", family: "stay", picker: false },
  { id: "map", label: "Map", group: "Interface", family: "place", picker: false },
  { id: "calendar", label: "Calendar", group: "Interface", family: "place", picker: false },
  { id: "compass", label: "Compass", group: "Interface", family: "place", picker: false },
  { id: "search", label: "Search", group: "Interface", family: "place", picker: false },
  { id: "walk", label: "Stroll", group: "Interface", family: "place", picker: false },
  { id: "camera", label: "Instagram", group: "Interface", family: "drink", picker: false },
  { id: "note", label: "TikTok", group: "Interface", family: "meal", picker: false },
  { id: "play", label: "YouTube", group: "Interface", family: "meal", picker: false },
  { id: "bird", label: "X", group: "Interface", family: "sea", picker: false },
  { id: "chat", label: "Reddit", group: "Interface", family: "gold", picker: false },
] as const satisfies readonly IconDef[];

export type IconName = (typeof ICONS)[number]["id"];

const byId = new Map<string, (typeof ICONS)[number]>(ICONS.map((icon) => [icon.id, icon]));

/** Stored list and cover values from before icon ids. */
const LEGACY_EMOJI: Record<string, IconName> = {
  "🍽️": "restaurant",
  "✨": "fine-dining",
  "🥩": "steak",
  "🌱": "vegan",
  "🦞": "seafood",
  "🍕": "pizza",
  "🍜": "ramen",
  "🌮": "tacos",
  "🥞": "brunch",
  "🥐": "bakery",
  "🍨": "dessert",
  "🍢": "street-food",
  "🍸": "cocktail-bar",
  "🍷": "wine-bar",
  "🍺": "pub",
  "🍻": "pub",
  "☕": "coffee",
  "🌇": "rooftop",
  "🪩": "nightlife",
  "🏖️": "beach",
  "🌿": "park",
  "🌳": "park",
  "🌅": "viewpoint",
  "🏛️": "museum",
  "🛍️": "shopping",
  "🧖": "spa",
  "🎯": "activity",
  "💎": "hidden-gem",
  "🏨": "hotel",
  "🚆": "transit",
  "🇲🇽": "mexican",
  "🇮🇹": "italian",
  "🇯🇵": "japanese",
  "🇮🇳": "indian",
  "🇹🇭": "thai",
  "🇪🇸": "spanish",
  "🇫🇷": "french",
  "🇬🇷": "greek",
  "🇰🇷": "korean",
  "🇨🇳": "chinese",
  "🇻🇳": "vietnamese",
  "🇱🇧": "middle-eastern",
  "🇹🇷": "turkish",
  "🏴󠁧󠁢󠁳󠁣󠁴󠁿": "scottish",
  "🇬🇧": "british",
  "🇺🇸": "american",
  "🇵🇪": "peruvian",
  "🇵🇹": "portuguese",
  "📍": "pin",
  "🥃": "mezcal",
  "📚": "book",
  "🥾": "boot",
  "🌊": "wave",
  "🏘️": "neighborhood",
  "🗺️": "map",
  "🧳": "luggage",
  "🏙️": "city",
  "🧸": "family",
  "⛰️": "mountain",
  "✈": "plane",
  "✈️": "plane",
  "🏠": "home",
  "⌂": "home",
  "✦": "ai",
  "🕯️": "candle",
  "🗓": "calendar",
  "🗓️": "calendar",
  "🚶": "walk",
  "🌧️": "rain",
  "🧭": "compass",
  "🔎": "search",
  "🔍": "search",
  "🧀": "french",
  "🎭": "museum",
  "🍣": "japanese",
};

export function isIconName(value: string | null | undefined): value is IconName {
  return Boolean(value && byId.has(value));
}

export function findIcon(id: string | null | undefined): (typeof ICONS)[number] | undefined {
  if (!id) return undefined;
  return byId.get(id);
}

export function iconLabel(id: string | null | undefined): string {
  if (!id) return "";
  return findIcon(id)?.label ?? id.replace(/-/g, " ");
}

export function iconFamily(id: string | null | undefined): (typeof ICON_FAMILIES)[IconFamily] {
  const icon = id ? findIcon(id) : undefined;
  return ICON_FAMILIES[icon?.family ?? "place"];
}

export function matchIconKey(value: string | null | undefined): IconName | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  if (isIconName(raw)) return raw;
  const direct = LEGACY_EMOJI[raw];
  if (direct) return direct;
  const bare = raw.replace(/\uFE0F/g, "");
  return LEGACY_EMOJI[bare] ?? null;
}

export function resolveIconKey(value: string | null | undefined, fallback: IconName = "pin"): IconName {
  return matchIconKey(value) ?? fallback;
}

export const PICKER_GROUPS = ["Food", "Drinks", "Places & Activities", "Stay & Practical", "Cuisine", "Occasion"] as const;

export function pickerIcons(group?: (typeof PICKER_GROUPS)[number]): IconDef[] {
  return ICONS.filter((icon) => icon.picker && (group == null || icon.group === group));
}
