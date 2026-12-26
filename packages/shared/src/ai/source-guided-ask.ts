import type { ClientMap } from "../domain/types";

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
  /** Extra nuance shown in parentheses in the Intent section (not appended inline). */
  intentDetail?: string;
  listHint: string;
  iconTags?: string[];
};

const INTENT_SPECS: Record<SourceGuidedIntent, IntentSpec> = {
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

export function mapPlaceContext(map: ClientMap): { mapName: string; destination: string; stay?: string; areaNote: string } {
  const mapName = map.title.trim() || "this map";
  const destination = map.destination?.trim() || mapName;
  const stay = map.kind === "trip" ? map.tripBrief.stayName?.trim() : undefined;
  const areaBits = [destination];
  if (stay) areaBits.push(`near stay: ${stay}`);
  return {
    mapName,
    destination,
    stay,
    areaNote: areaBits.join(" · "),
  };
}

const WORKFLOW = `## What to do

1. Call get_ai_guide, get_user_profile, and get_map on my Via-MX map first. Respect my Taste Profile and dietary needs (${"{{DIETARY}}"}use get_user_profile for specifics). Reading these is only preparation: carry on with the steps below in the same reply, without waiting for me to say go on.
2. Prefer places that **two or more** trusted source types agree on. When sources conflict, say so in the note and prefer the stronger evidence.
3. For **every** place you pin: call search_places and verify name, address, and coordinates before add_place or bulk_add_places. Never invent venues, scores, or awards.
4. Pin to a suitable list (for example "{{LIST}}") with sources on each place: link, creator handle or publication, score or award when applicable, and a short note on what was said.
5. If a place is already on the map, skip it or add the new source to research_notes — do not duplicate pins.
6. If you only see a place inside a TikTok/Instagram preview and cannot open the post, you may list it with provenance but mark it **unconfirmed** in research_notes until search_places backs it.
7. Always finish with a written answer in this chat: a short summary of what you added and why (sources used, any gaps).`;

export function buildSourceGuidedAsk(map: ClientMap, intent: SourceGuidedIntent): string {
  const spec = INTENT_SPECS[intent];
  const ctx = mapPlaceContext(map);
  const cityKey = normalizeCityHintKey(ctx.destination, map.title);
  const guidance = sourceGuidanceFor(cityKey, intent);

  const intentTail = spec.intentDetail ? ` (${spec.intentDetail})` : "";
  const intentBlock = `## Intent\nFind ${spec.intentPhrase}${intentTail} for someone using Via-MX map "${ctx.mapName}".`;

  const placeBlock = `## Place\nFocus on **${ctx.destination}**${ctx.stay ? ` (staying near **${ctx.stay}** when distance matters)` : ""}. Use the map destination and trip brief — not a generic guidebook city.`;

  const sourceLines = [
    "## Trusted sources (look up current results)",
    "Use these source **types** and any **starting hints** below — rankings and winners change; always verify the latest lists and posts.",
    ...guidance.categories.map((c) => `- ${c}`),
  ];
  if (guidance.specialists.length) {
    sourceLines.push("", "**Starting hints for this city and intent (verify, do not quote from memory):**");
    sourceLines.push(...guidance.specialists.map((s) => `- ${s}`));
  }

  const workflow = WORKFLOW.replace("{{LIST}}", spec.listHint).replace(
    "{{DIETARY}}",
    "",
  );

  if (intent === "local-influencers") {
    sourceLines.push(
      "",
      "Only pin places backed by a social source you actually found. Skip anything without a cited post or video.",
    );
  }

  if (intent === "hidden-gems") {
    sourceLines.push(
      "",
      `Call get_playbook("hidden-gems", { map_name: "${ctx.mapName}" }) first and follow it for icons, tags (hidden-gem, local-favourite) and note style.`,
    );
  }

  return [
    `Using my Via-MX map "${ctx.mapName}", help me find ${spec.intentPhrase}${intentTail}.`,
    "",
    intentBlock,
    "",
    placeBlock,
    "",
    sourceLines.join("\n"),
    "",
    workflow,
  ].join("\n");
}

export function primaryIntentSearches(map: ClientMap): { label: string; prompt: string }[] {
  const intents: SourceGuidedIntent[] = ["eat", "drink", "things-to-do", "hidden-gems"];
  return intents.map((id) => ({
    label: INTENT_SPECS[id].label,
    prompt: buildSourceGuidedAsk(map, id),
  }));
}

const CUSTOM_INTENT_RULES: { pattern: RegExp; intent: SourceGuidedIntent }[] = [
  { pattern: /\bpizza\b/i, intent: "pizza" },
  { pattern: /\bburger(s)?\b/i, intent: "burgers" },
  { pattern: /\btaco(s)?\b/i, intent: "eat" },
  { pattern: /\bauthentic\b|\blocal food\b|\bwhere locals\b/i, intent: "hidden-gems" },
  { pattern: /\bdate night\b|\bromantic\b|\banniversary\b/i, intent: "date-night" },
  { pattern: /\bcoffee\b|\bcaf[eé]\b|\bbaker(y|ies)\b/i, intent: "coffee" },
  { pattern: /\binfluencer(s)?\b|\btiktok\b|\binstagram\b/i, intent: "local-influencers" },
];

export function inferSourceGuidedIntent(text: string): SourceGuidedIntent | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  for (const rule of CUSTOM_INTENT_RULES) {
    if (rule.pattern.test(trimmed)) return rule.intent;
  }
  return null;
}

/** Wrap a free-text ask with place + source guidance when we can infer food intent. */
export function buildCustomSourceGuidedAsk(map: ClientMap, text: string): string {
  const request = text.trim().replace(/\s+/g, " ");
  if (/^using my via-mx map/i.test(request)) return request;

  const inferred = inferSourceGuidedIntent(request);
  if (inferred) {
    const base = buildSourceGuidedAsk(map, inferred);
    const sentence = /^[a-z]/.test(request) ? request : request.charAt(0).toLowerCase() + request.slice(1);
    const tacoExtra = /\btaco(s)?\b/i.test(request)
      ? `\nPrioritize taquerías and taco specialists for ${mapPlaceContext(map).destination}; include taco-focused creators and local guides.`
      : "";
    return `${base}\n\n## My question\n${sentence}${tacoExtra}`;
  }

  const ctx = mapPlaceContext(map);
  const cityKey = normalizeCityHintKey(ctx.destination, map.title);
  const guidance = sourceGuidanceFor(cityKey, "eat");
  return [
    `Using my Via-MX map "${ctx.mapName}", ${request.charAt(0).toLowerCase() + request.slice(1)}`,
    "",
    `## Place\n${ctx.areaNote}`,
    "",
    "## Sources",
    "Look up current local critics, awards, and creator posts relevant to this question. Verify every pin with search_places.",
    ...guidance.specialists.slice(0, 2).map((s) => `- ${s}`),
    "",
    WORKFLOW.replace("{{LIST}}", "Saved places").replace("{{DIETARY}}", ""),
  ].join("\n");
}