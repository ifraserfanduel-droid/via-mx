import type { ClientMap } from "../domain/types";
import { viaMxAsk } from "./via-mx-ask";

export type SourceGuidedIntent =
  | "eat"
  | "drink"
  | "things-to-do"
  | "hidden-gems"
  | "pizza"
  | "burgers"
  | "authentic-local"
  | "date-night"
  | "coffee"
  | "local-influencers";

export type CityHintKey = "new-york" | "london" | "mexico-city" | "los-angeles" | "generic";

export type IntentSpec = {
  label: string;
  intentPhrase: string;
  /** Extra nuance shown in parentheses. */
  intentDetail?: string;
  /** Suggested list for the places this search adds. */
  listHint: string;
  iconTags?: string[];
};

export const INTENT_SPECS: Record<SourceGuidedIntent, IntentSpec> = {
  eat: {
    label: "Eat",
    intentPhrase: "the best places to eat",
    intentDetail: "restaurants, counters and rooms worth planning around, matched to my taste",
    listHint: "Eat",
    iconTags: ["restaurant"],
  },
  drink: {
    label: "Drink",
    intentPhrase: "the best bars, coffee shops and drinks spots",
    listHint: "Drink",
    iconTags: ["bar", "coffee", "cocktail-bar"],
  },
  "things-to-do": {
    label: "Things to do",
    intentPhrase: "sights, activities and experiences",
    intentDetail: "museums, walks, markets and things worth doing, not only restaurants",
    listHint: "Things to do",
    iconTags: ["museum", "activity", "hidden-gem"],
  },
  "hidden-gems": {
    label: "Hidden gems",
    intentPhrase: "local favourites off the tourist trail",
    intentDetail: "neighbourhood places residents use, not postcard queues",
    listHint: "Hidden gems",
    iconTags: ["hidden-gem", "local-favourite"],
  },
  pizza: {
    label: "Pizza",
    intentPhrase: "great pizza",
    listHint: "Pizza",
    iconTags: ["pizza", "restaurant"],
  },
  burgers: {
    label: "Burgers",
    intentPhrase: "standout burgers",
    listHint: "Burgers",
    iconTags: ["burger", "restaurant"],
  },
  "authentic-local": {
    label: "Authentic local",
    intentPhrase: "authentic local food",
    intentDetail: "where residents actually eat, not tourist traps",
    listHint: "Local favorites",
    iconTags: ["restaurant", "local"],
  },
  "date-night": {
    label: "Date night",
    intentPhrase: "date-night restaurants and bars with the right atmosphere",
    listHint: "Date night",
    iconTags: ["restaurant", "date-night", "bar"],
  },
  coffee: {
    label: "Coffee",
    intentPhrase: "excellent coffee shops and bakeries",
    listHint: "Coffee",
    iconTags: ["coffee", "bakery"],
  },
  "local-influencers": {
    label: "Local influencers",
    intentPhrase: "places to eat and drink that local creators and influencers recommend",
    listHint: "Influencer picks",
  },
};

export function normalizeCityHintKey(destination: string, mapTitle: string): CityHintKey {
  const text = `${destination} ${mapTitle}`.toLowerCase();
  if (/\b(nyc|new york|manhattan|brooklyn|queens|bronx)\b/.test(text)) return "new-york";
  if (/\b(london|shoreditch|soho|camden)\b/.test(text)) return "london";
  if (/\b(mexico city|cdmx|ciudad de m[eé]xico)\b/.test(text)) return "mexico-city";
  if (/\b(los angeles|la\b|silver lake|hollywood)\b/.test(text)) return "los-angeles";
  return "generic";
}

export type SourceGuidance = {
  categories: string[];
  specialists: string[];
};

export function sourceGuidanceFor(cityKey: CityHintKey, intent: SourceGuidedIntent): SourceGuidance {
  const social =
    "Local creators on TikTok, Instagram, YouTube, X, and Reddit (only cite posts or videos you can open or clearly identify — not listicles or map aggregators).";
  const awards =
    "Current award lists and rankings for this city and cuisine (look up the latest year; do not assume last year's winners still hold).";
  const critics = "Respected local food critics, city magazines, and established restaurant guides.";
  const google = "Cross-check every candidate with search_places; never invent a venue.";

  const base: SourceGuidance = {
    categories: [critics, awards, social, google],
    specialists: [],
  };

  if (intent === "local-influencers") {
    return {
      categories: [
        social,
        "Local food writers and neighborhood accounts that focus on this city.",
        "Only add places backed by a post or video you actually found, and cite it.",
        google,
      ],
      specialists: [],
    };
  }

  if (intent === "eat" || intent === "hidden-gems" || intent === "authentic-local") {
    base.specialists.push(
      "Residents and local food writers who focus on everyday neighbourhood spots, not visitor listicles.",
    );
    if (cityKey === "mexico-city") {
      base.specialists.push(
        "CDMX food writers, market-focused accounts, and trusted local creators covering fondas, cantinas and street food.",
      );
    }
  }

  if (intent === "drink") {
    base.specialists.push(
      "Local bar and coffee reviewers, natural-wine and cocktail communities, and neighbourhood pub guides from the current year.",
    );
  }

  if (intent === "things-to-do") {
    return {
      categories: [
        critics,
        "Museum and culture listings, reputable city magazines, and respected local guides (not generic TripAdvisor roundups).",
        social,
        google,
      ],
      specialists: [
        "Local culture writers and creators who cover exhibitions, walks, markets and experiences in this destination.",
      ],
    };
  }

  if (intent === "hidden-gems") {
    base.categories.unshift(
      "Neighbourhood guides and local magazines that cover places locals actually use.",
    );
  }

  if (intent === "pizza" && cityKey === "new-york") {
    base.specialists.push(
      "Dave Portnoy's One Bite pizza reviews and scores (find his current NY pizza coverage and rankings).",
      "Other NYC pizza-focused reviewers and pizza community accounts — look up who is active now.",
    );
  } else if (intent === "pizza") {
    base.specialists.push(
      "City-specific pizza reviewers, pizza subreddits, and creator accounts known for pizza in this destination.",
    );
  }

  if (intent === "burgers" && cityKey === "london") {
    base.specialists.push(
      "World's 101 Best Burger Places and similar annual burger rankings (look up the current list and London standings).",
      "UK National Burger Awards and respected London burger writers — find the latest results.",
      "Start by searching whether Bleecker or other London names appear on current-year lists (do not treat past headlines as fact without verifying).",
    );
  } else if (intent === "burgers") {
    base.specialists.push(
      "Local burger awards, burger-focused creators, and city burger roundups from the current year.",
    );
  }

  if (intent === "date-night") {
    base.specialists.push("Guides and critics known for romantic or special-occasion dining in this city.");
  }

  if (intent === "coffee") {
    base.specialists.push(
      "Specialty coffee roasters, local café reviewers, and bakery-focused creators in this city.",
    );
  }

  return base;
}

export function mapPlaceContext(map: Pick<ClientMap, "title" | "destination">): { mapName: string; destination: string } {
  const mapName = map.title.trim() || "this map";
  return { mapName, destination: map.destination?.trim() || mapName };
}

export function buildSourceGuidedAsk(map: ClientMap, intent: SourceGuidedIntent): string {
  const spec = INTENT_SPECS[intent];
  const { mapName, destination } = mapPlaceContext(map);
  const where = destination === mapName ? "" : ` in ${destination}`;
  const detail = spec.intentDetail ? ` (${spec.intentDetail})` : "";
  return viaMxAsk(map, `find ${spec.intentPhrase}${where}${detail} and add them to the map.`);
}

export function primaryIntentSearches(map: ClientMap): { label: string; prompt: string }[] {
  const intents: SourceGuidedIntent[] = ["eat", "drink", "things-to-do", "hidden-gems"];
  return intents.map((id) => ({
    label: INTENT_SPECS[id].label,
    prompt: buildSourceGuidedAsk(map, id),
  }));
}

/** First match wins, so the narrower intents come before the broad ones. */
const INTENT_RULES: { pattern: RegExp; intent: SourceGuidedIntent }[] = [
  { pattern: /\binfluencers?\b|\bcreators?\b|\btiktok\b|\binstagram\b/i, intent: "local-influencers" },
  { pattern: /\bpizzas?\b|\bpizzerias?\b/i, intent: "pizza" },
  { pattern: /\bburgers?\b/i, intent: "burgers" },
  { pattern: /\bdate[- ]nights?\b|\bromantic\b|\banniversary\b/i, intent: "date-night" },
  { pattern: /\bauthentic\b|\blocal food\b|\bwhere locals\b|\bhidden gems?\b|\btourist trail\b|\blocal favou?rites?\b/i, intent: "hidden-gems" },
  { pattern: /\bbars?\b|\bpubs?\b|\bcocktails?\b|\bwines?\b|\bdrinks?\b/i, intent: "drink" },
  { pattern: /\bcoffees?\b|\bcaf[eé]s?(?![\p{L}])|\bbaker(?:y|ies)\b/iu, intent: "coffee" },
  { pattern: /\bmuseums?\b|\bgaller(?:y|ies)\b|\bsights?\b|\bsightseeing\b|\bactivit(?:y|ies)\b|\bthings to do\b|\bwalks?\b|\bmarkets?\b/i, intent: "things-to-do" },
  { pattern: /\btacos?\b|\beat(?:ing)?\b|\bfood\b|\brestaurants?\b|\bbreakfast\b|\bbrunch\b|\blunch\b|\bdinner\b/i, intent: "eat" },
];

export function inferSourceGuidedIntent(text: string): SourceGuidedIntent | null {
  return INTENT_RULES.find((rule) => rule.pattern.test(text))?.intent ?? null;
}

/** The person's own words, sent as typed. The server works out how to handle them. */
export function buildCustomSourceGuidedAsk(map: ClientMap, text: string): string {
  const request = text.trim().replace(/\s+/g, " ");
  if (/^us(?:ing my|e the) via-mx (?:map|connector)/i.test(request)) return request;
  return viaMxAsk(map, request);
}
