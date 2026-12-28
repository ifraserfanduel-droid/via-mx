import type { IconName } from "../icons/catalog";

/** The date on the terms page. Change it when people need to agree again. */
export const TERMS_VERSION = "2026-12-22";

/** Kept on the account, so the app and the website never ask twice. */
export function acceptedTerms(metadata: Record<string, unknown> | undefined): boolean {
  return metadata?.terms_version === TERMS_VERSION;
}

export function termsAcceptance(now: Date): { terms_version: string; terms_accepted_at: string } {
  return { terms_version: TERMS_VERSION, terms_accepted_at: now.toISOString() };
}

export const SETUP_STEPS = 4;

export function setupHeading(step: number, firstName: string): { title: string; intro: string } {
  const comma = firstName ? `, ${firstName}` : "";
  if (step === 1) return { title: `Hungry${comma}?`, intro: "Tap what you love. Your AI uses it to pick your places." };
  if (step === 2) return { title: "Your kind of trip", intro: "What makes a good day out for you?" };
  if (step === 3) return { title: "Who's coming?", intro: "Last one, then your map. You can change this any time." };
  return { title: "Let's go!", intro: "A few quick taps and your map opens right where you are." };
}

/** Icons for the setup choices, matching the pins those places get on the map. */
export const CHOICE_ICONS: Partial<Record<string, IconName>> = {
  Vegetarian: "vegan",
  Vegan: "vegan",
  Pescatarian: "seafood",
  "Neighborhood gems": "hidden-gem",
  "Fine dining": "fine-dining",
  "Street food": "street-food",
  "Brunch & bakeries": "bakery",
  "Late-night eats": "pizza",
  "Craft cocktails": "cocktail-bar",
  "Mezcal & agave": "mezcal",
  "Wine bars": "wine-bar",
  "Specialty coffee": "coffee",
  "Pubs & craft beer": "pub",
  "Whisky bars": "whisky",
  "Rooftop bars": "rooftop",
  "Local classics": "restaurant",
  "Food markets": "market",
  Seafood: "seafood",
  "Pizza & pasta": "italian",
  "Steak & BBQ": "steak",
  Burgers: "burger",
  Tacos: "tacos",
  "Noodles & ramen": "ramen",
  "Curry & spice": "indian",
  "Desserts & ice cream": "dessert",
  Beaches: "beach",
  Culture: "museum",
  Nightlife: "nightlife",
  Nature: "park",
  Shopping: "shopping",
  Wellness: "spa",
  Adventure: "mountain",
  History: "landmark",
  "Live music": "live-music",
  "Theatre & shows": "theatre",
  Sport: "sports",
  Viewpoints: "viewpoint",
  "Theme parks": "theme-park",
  Walking: "walk",
  "Public transport": "transit",
  Bike: "cycling",
  Solo: "walk",
  Partner: "candle",
  Friends: "festival",
  Family: "family",
  "Dog-friendly": "dog-friendly",
};
