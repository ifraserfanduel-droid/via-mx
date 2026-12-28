import { BOOKING_RULE, GROUP_RULE, MENU_RULE, PIN_MIX_RULE, PLACE_NOTE_RULE, SOURCES_RULE, VEGAN_RULE } from "@/lib/ai/planning-rules";
import { PIN_ICONS, normalizeTags, tagLabel, toPriceLevel } from "@/lib/places/taxonomy";

export type PlaybookScope = "all" | "city" | "trip";

export interface PlaybookParams {
  cuisine?: string;
  filters?: string[];
  priceLevel?: number | null;
  mapName?: string;
}

export interface Playbook {
  slug: string;
  title: string;
  shortLabel: string;
  icon: string;
  description: string;
  scope: PlaybookScope;
  supportsCuisine?: boolean;
  renderPlaybookMarkdown: (params?: PlaybookParams) => string;
}

const CUISINES = PIN_ICONS.filter((icon) => icon.group === "Cuisine");

export function findPlaybook(slug: string): Playbook | undefined {
  const key = slug.trim().toLowerCase().replace(/\.md$/, "");
  return PLAYBOOKS.find((playbook) => playbook.slug === key);
}

export function playbookParamsFrom(input: {
  cuisine?: string | null;
  filters?: string[] | null;
  priceLevel?: unknown;
  mapName?: string | null;
}): PlaybookParams {
  const cuisine = input.cuisine ? normalizeTags([input.cuisine])[0] : undefined;
  return {
    cuisine,
    filters: normalizeTags(input.filters ?? []),
    priceLevel: toPriceLevel(input.priceLevel),
    mapName: input.mapName?.trim() || undefined,
  };
}

function city(params?: PlaybookParams): string {
  return params?.mapName?.trim() || "the map's city";
}

function standards(): string {
  return `## How to save a place

1. Call \`start_request\`, or \`get_user_profile\` and \`get_map\` if you do not have it, before you add anything. ${GROUP_RULE} ${VEGAN_RULE} Skip a place the map already has.
2. Call \`search_places\` before every \`add_place\` or \`bulk_add_places\`. Save the Google place id, coordinates, address, rating, and hours. Never invent a coordinate. ${SOURCES_RULE}
3. Set one primary \`icon\` slug and every tag that is true. \`price_level\` is 1–4 (£–££££). A cuisine slug can be the icon while \`restaurant\`, \`bar\`, and \`great-cocktails\` stay on the tags.
4. ${PLACE_NOTE_RULE} ${MENU_RULE} ${BOOKING_RULE} Pass \`sources\` for each link, or \`provenance: "own_knowledge"\`, or \`provenance: "friend_tip"\` with \`friend_name\`. A note is not saved without one of those.
5. ${PIN_MIX_RULE} To change a pin after saving, call \`set_place_composition\` with at most 3 slices whose weights are eighths and add up to 8, plus a one-line \`rationale\`. That overrides the suggested mix. A taproom that also serves food is 7 \`pub\` and 1 \`restaurant\`. A fully vegan cuisine is 4 and 4. A national cuisine is the icon slug even at home; the map draws a restaurant or a matching dish when that cuisine is local.`;
}

function cuisineIcon(slug: string | undefined) {
  if (!slug) return undefined;
  return CUISINES.find((icon) => icon.id === slug);
}

function frame(title: string, intro: string, steps: string, params?: PlaybookParams): string {
  const where = params?.mapName ? `Map: **${params.mapName}**.` : "Use the map named in the user's message.";
  return `# ${title}

${where}

${intro}

${steps}

${standards()}
`;
}

export const PLAYBOOKS: Playbook[] = [
  {
    slug: "michelin-dining",
    title: "Michelin & Fine Dining",
    shortLabel: "Michelin",
    icon: "fine-dining",
    description: "Stars, Bib Gourmand, and Michelin-selected rooms worth booking.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Michelin & Fine Dining",
        `Find the Michelin-starred, Bib Gourmand, and Michelin-selected restaurants in ${city(params)} that fit this person's taste and budget.`,
        `## Steps

1. Search for current Michelin Guide restaurants in ${city(params)}: stars, Bib Gourmand, and Michelin-selected. Prefer the guide's current list, then confirm each name with \`search_places\`.
2. Do not award a star the listing does not support. If Google or the restaurant's own site does not back the Michelin status, say "unconfirmed" in the note or skip it.
3. Save 4–6 rooms, not a directory. Mix one special-occasion star with a Bib Gourmand or selected address that is easier to book.
4. Set \`icon: "fine-dining"\`, \`price_level\` 3 or 4, and tags \`tasting-menu\`, \`booking-needed\`, \`dinner\`, and \`date-night\` when they are true. Add \`vegetarian\` or \`vegan\` when the menu actually supports it.
5. In \`research_notes\`, name the booking lead time (walk-in, days, or weeks) and one signature dish.`,
        params,
      ),
  },
  {
    slug: "cocktail-and-wine",
    title: "Cocktails & Wine Bars",
    shortLabel: "Cocktails & wine",
    icon: "cocktail-bar",
    description: "Craft cocktails, natural wine, and rooms that are serious about the glass.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Cocktails & Wine Bars",
        `Find craft cocktail bars, natural-wine bars, and speakeasies in ${city(params)}.`,
        `## Steps

1. Search separately for craft cocktails, natural wine, and a speakeasy or hotel bar. Confirm each with \`search_places\`.
2. Choose the icon from the room's main offer: \`cocktail-bar\` for cocktails, \`wine-bar\` for wine. A place that does both still gets one icon and both tags.
3. Tags to apply when true: \`great-cocktails\`, \`wine-bar\`, \`natural-wine\`, \`bar\`, \`drinks\`. Add \`date-night\`, \`lively\`, or \`quiet-intimate\` from the room, and \`late-night\` when it actually runs late.
4. Say in the note whether to walk in or book, the style of drink to order, and who it is wrong for.
5. Save 5–7 bars. Skip chains and tourist cocktail menus.`,
        params,
      ),
  },
  {
    slug: "bars",
    title: "Bars",
    shortLabel: "Bars",
    icon: "pub",
    description: "Pubs, wine bars, taprooms, whisky bars, rooftops, and late-night rooms with local character.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Bars",
        `Find the great bars of ${city(params)} across the whole range: traditional pubs, wine bars, craft-beer taprooms, whisky and spirits bars, rooftop bars, late-night bars, and live-music bars. Prefer rooms with local character and authentic favourites. Skip chains and tourist bars. Keep the cocktails playbook for rooms that are mainly about the cocktail; this list is bars of every kind.`,
        `## Steps

1. Search separately for a traditional pub, a wine bar, a craft-beer taproom, a whisky or spirits bar, a rooftop or late-night bar, and a live-music bar. Confirm every name with \`search_places\`.
2. Choose the icon from the room, not from a generic bar: \`pub\` for a pub, \`wine-bar\` for wine, \`cocktail-bar\` only when cocktails are the point of the room, \`rooftop\` for a rooftop, \`nightlife\` for late-night or live music.
3. Always set tags \`bar\` and \`drinks\`. Add every other tag that is true: \`pub\`, \`wine-bar\`, \`natural-wine\`, \`craft-beer\`, \`great-cocktails\`, \`rooftop\`, \`late-night\`, \`lively\`, \`local-favourite\`, \`walk-in-friendly\`. A neighbourhood pub is \`icon: "pub"\` with \`pub\` and \`bar\`, not \`cocktail-bar\`. A taproom or brewery that also serves lunch or dinner is \`set_place_composition\` slices \`[{key:"pub",weight:7},{key:"restaurant",weight:1}]\` with a one-line rationale. A plain taproom with no food stays a full beer pin.
4. In \`research_notes\`, say what to order, whether locals actually drink there, and whether to walk in or book. Name the kind of bar in the first sentence.
5. Save 6–8 bars that cover more than one kind of room. Drop hotel chains, airport bars, and anywhere the only reason to go is the view.`,
        params,
      ),
  },
  {
    slug: "cuisine-hunt",
    title: "Cuisine Hunt",
    shortLabel: "Cuisine hunt",
    icon: "mexican",
    description: "A national cuisine, pinned with its dish icon, wherever the map is.",
    scope: "all",
    supportsCuisine: true,
    renderPlaybookMarkdown: (params) => {
      const cuisine = cuisineIcon(params?.cuisine);
      const named = cuisine ? cuisine.label : "the requested cuisine";
      const iconLine = cuisine
        ? `Set \`icon: "${cuisine.id}"\` so the pin draws the ${cuisine.label} dish.`
        : `Ask which cuisine, then set \`icon\` to that cuisine slug. Cuisines: ${CUISINES.map((item) => `\`${item.id}\``).join(", ")}.`;
      const tagLine = cuisine
        ? `Always include the tag \`${cuisine.id}\`.`
        : "Always include the cuisine slug as a tag.";
      return frame(
        "Cuisine Hunt",
        `Find the best ${named} restaurants and bars in ${city(params)}, including when that cuisine is far from home.`,
        `## Steps

1. ${cuisine ? `The cuisine is \`${cuisine.id}\`.` : "No cuisine was passed. Ask, then call this playbook again with \`cuisine\`."} Search for dedicated restaurants first, then a strong bar that cooks the same cuisine.
2. ${iconLine} ${tagLine} Also add \`restaurant\` and, when the room pours, \`bar\` and \`great-cocktails\`. Add \`dinner\` or \`lunch\` for the meal they are known for.
3. A Mexican spot in Edinburgh is \`icon: "mexican"\` and \`tags: ["mexican", "restaurant", "bar", "great-cocktails", "dinner"]\` when all of that is true. Do the same for whichever cuisine this run is. Still set the cuisine slug at home; the map draws a restaurant or a matching dish when that cuisine is local. If it is fully vegan, call \`set_place_composition\` with 4 of the cuisine and 4 \`vegan\`. If vegan is only part of the menu, use 6 cuisine and 2 \`vegan\`.
4. Save 5–7 places. Note what to order and whether it is a restaurant, a bar, or both.`,
        params,
      );
    },
  },
  {
    slug: "hidden-gems",
    title: "Local Hidden Gems",
    shortLabel: "Hidden gems",
    icon: "hidden-gem",
    description: "Neighbourhood places locals use, not the postcard queue.",
    scope: "city",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Local Hidden Gems",
        `Find neighbourhood favourites in ${city(params)} that locals actually go to.`,
        `## Steps

1. Read the taste profile and dealbreakers first. Reject tourist traps, chains, and places whose appeal is the view or the queue.
2. Search neighbourhood by neighbourhood for independent restaurants, pubs, cafes, and shops with a local reputation. Confirm each with \`search_places\`.
3. Tag every save with \`hidden-gem\` and \`local-favourite\`. Use \`icon: "hidden-gem"\` unless a more specific icon (a cuisine, \`pub\`, \`coffee\`, \`bakery\`) tells the truth faster. Keep the hidden-gem tag either way.
4. Add the real meal, drink, and setting tags. A quiet wine bar that locals use is still \`wine-bar\`, \`great-cocktails\` or \`natural-wine\`, and \`quiet-intimate\` when those fit.
5. Save 6 places. The note should say which neighbourhood and why a local would choose it over the famous alternative.`,
        params,
      ),
  },
  {
    slug: "date-night",
    title: "Date Night",
    shortLabel: "Date night",
    icon: "candle",
    description: "An intimate dinner with a cocktail or wine bar nearby.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Date Night",
        `Build date-night pairs in ${city(params)}: an intimate dinner and a nearby drink before or after.`,
        `## Steps

1. Find 3 intimate restaurants and, for each, a cocktail bar or wine bar within a short walk. Confirm both with \`search_places\`.
2. Dinner pins: \`icon: "fine-dining"\` or \`icon: "restaurant"\`, tags \`date-night\`, \`quiet-intimate\`, \`dinner\`, and \`booking-needed\` when a table matters.
3. Drink pins: \`icon: "cocktail-bar"\` or \`icon: "wine-bar"\`, tags \`date-night\`, \`drinks\`, and \`great-cocktails\` or \`wine-bar\` / \`natural-wine\`.
4. In the notes, name the pair and the walking order: drink then dinner, or dinner then one more glass. Skip loud rooms and places that only work for groups.
5. Honour dietary needs on the dinner, not only the vibe.`,
        params,
      ),
  },
  {
    slug: "coffee-and-bakeries",
    title: "Coffee & Bakeries",
    shortLabel: "Coffee & bakeries",
    icon: "coffee",
    description: "Specialty roasters, artisan bakeries, and the morning pastry.",
    scope: "city",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Coffee & Bakeries",
        `Find specialty coffee and artisan bakeries in ${city(params)} for a morning that is worth leaving the house.`,
        `## Steps

1. Search for independent roasters and bakeries. Confirm hours with \`search_places\`, especially opening time.
2. Coffee bars get \`icon: "coffee"\` and tags \`specialty-coffee\`, \`cafe\`, \`breakfast\`. Add \`good-for-work\` only when a laptop is genuinely welcome.
3. Bakeries get \`icon: "bakery"\` and tags \`bakery\`, \`breakfast\`. A place that is both keeps one icon and both tags.
4. Save 5–6. Name the drink or pastry to order. Skip hotel breakfast and chain espresso.
5. If the taste profile avoids dairy or gluten, say whether the counter can handle that.`,
        params,
      ),
  },
  {
    slug: "vegan-and-plant",
    title: "Plant-Based & Vegan",
    shortLabel: "Plant-based",
    icon: "vegan",
    description: "Dedicated vegan rooms and kitchens with a real plant menu.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Plant-Based & Vegan",
        `Find dedicated vegan restaurants in ${city(params)}, plus a few kitchens where the vegan menu is the point, not a side salad.`,
        `## Steps

1. If the profile is vegetarian or vegan, do not add a place that would make them negotiate. Search dedicated vegan rooms first.
2. Set \`icon: "vegan"\`. Tags: \`vegan\` and \`vegetarian\`, plus \`restaurant\` or \`cafe\`. Add \`great-cocktails\`, \`dinner\`, \`brunch\`, or \`date-night\` when they are true.
3. A vegan spot with serious cocktails is \`icon: "vegan"\` and \`tags: ["vegan", "vegetarian", "great-cocktails", "dinner"]\`. Call \`set_place_composition\` so a fully vegan cuisine is half cuisine and half \`vegan\` (4 and 4). When vegan is a feature of another restaurant, tag \`vegan-options\` and give \`vegan\` 2 eighths, keeping the rest on the cuisine. Say which dishes are vegan in the rationale.
4. Save 5–7. Note the dish to order and whether the drinks list is an afterthought.
5. Confirm the place is still open and still plant-based with \`search_places\`.`,
        params,
      ),
  },
  {
    slug: "multi-stop-trip",
    title: "Multi-Stop Trip",
    shortLabel: "Multi-stop",
    icon: "map",
    description: "Iconic sights, local food, and a day-by-day plan for every leg.",
    scope: "trip",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Multi-Stop Trip",
        `Plan ${city(params)} as a route. Follow every leg in \`trip_brief.stops\` in chronological order.`,
        `## Steps

1. Call \`get_map\`. Read \`trip_brief.tripType\`, \`trip_brief.arrival\`, \`trip_brief.departure\`, and \`trip_brief.stops\`. Each stop has \`name\`, \`startDate\`, \`endDate\`, \`stayName\`, \`lat\`, and \`lng\`.
2. Walk the stops in chronological order. Finish one city before you start the next.
3. For each stop, \`search_places\` for iconic must-sees and one local food stop. Match the trip type: landmarks and museums for a city break, beaches for a beach trip, markets for food and wine, parks and interactive museums for a family trip.
4. Save each place with one \`icon\` and the tags that are true, including \`iconic\`. Add \`booking-needed\` or \`kid-friendly\` when they apply.
5. Call \`upsert_trip_day\` for the days between that stop's \`startDate\` and \`endDate\`, then add the saved places before moving to the next leg.
6. The first day starts from \`trip_brief.arrival\` and the last day ends at \`trip_brief.departure\`, even when you fly home from a different city than you flew into.`,
        params,
      ),
  },
  {
    slug: "weekend-itinerary",
    title: "Build Itinerary",
    shortLabel: "Build itinerary",
    icon: "calendar",
    description: "Cluster saved places into days you can actually walk.",
    scope: "trip",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Build Itinerary",
        `Turn ${city(params)} into realistic days. Use places already on the map, and research new ones only where a day is thin.`,
        `## Steps

1. Call \`get_map\` and \`get_itinerary\`. Read \`trip_brief\` dates, stay name, and stay coordinates.
2. If the map already has enough places, do not go hunting. Cluster what is saved by neighbourhood and time of day.
3. If a day is empty, \`search_places\` for the missing meal or sight, then save it with the right icon and tags before you schedule it.
4. Call \`upsert_trip_day\` for each day, then \`add_itinerary_stop\` in walking order. Use \`reorder_itinerary_stops\` so the sequence is geographic, not a wishlist.
5. Keep the pace from the taste profile. One serious meal, coffee, and a single anchor sight is a day. Do not stack three book-ahead dinners.
6. Leave a short note on the day: where to start and what to skip if you are tired.`,
        params,
      ),
  },
  {
    slug: "near-my-stay",
    title: "Near My Stay",
    shortLabel: "Near my stay",
    icon: "walk",
    description: "Coffee, dinner, and a drink within a short walk of the hotel.",
    scope: "trip",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Near My Stay",
        `Find walkable coffee, dinner, and drinks within 10–15 minutes of the stay on ${city(params)}.`,
        `## Steps

1. Read \`trip_brief.stay_name\`, \`stay_lat\`, and \`stay_lng\`. If those are empty, use a saved place with \`icon: "hotel"\`. If neither exists, ask where they are staying before you search.
2. Call \`search_places\` with that latitude and longitude as the bias. Keep results inside a 10–15 minute walk. Reject a "near" place that is a taxi ride.
3. Save a small set: one \`coffee\` for the morning, one dinner (\`restaurant\` or a more specific icon), and one \`cocktail-bar\` or \`wine-bar\`. Tag \`breakfast\`, \`dinner\`, or \`drinks\` to match.
4. In the note, say the walk in minutes from the stay and what to order. Mention booking only when the room needs it.
5. Do not duplicate a place already saved closer to the hotel.`,
        params,
      ),
  },
  {
    slug: "rainy-day",
    title: "Rainy Day Plan",
    shortLabel: "Rainy day",
    icon: "rain",
    description: "Museums, snug pubs, wine bars, and a long lunch indoors.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Rainy Day Plan",
        `Plan an indoor day in ${city(params)} for weather that makes the street unpleasant.`,
        `## Steps

1. Build one sequence: a late morning indoors, a long lunch, and an afternoon drink that does not require a terrace.
2. Search museums, galleries, covered markets, snug pubs, wine bars, and restaurants that are good for a long lunch. Confirm each with \`search_places\`.
3. Icons: \`museum\` for galleries and museums, \`pub\` for a snug pub, \`wine-bar\` or \`cocktail-bar\` for the drink, \`restaurant\` or \`fine-dining\` for lunch. Tag \`lunch\` or \`dinner\`, \`drinks\`, and \`quiet-intimate\` or \`lively\` as the room deserves.
4. Skip beaches, viewpoints, and outdoor markets. A covered market is allowed.
5. Save 4–6 places and say the order to do them in so nobody crosses town in the rain twice.`,
        params,
      ),
  },
  {
    slug: "authentic-local",
    title: "Authentic Local",
    shortLabel: "Authentic local",
    icon: "compass",
    description: "Neighbourhood food, markets, and independent rooms that belong to the city.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Authentic Local",
        `Find deeply local experiences in ${city(params)}: traditional dishes, neighbourhood markets, historic pubs, and independent craft or cultural spots. Skip chains and generic tourist traps.`,
        `## Steps

1. Read the taste profile. Prefer places a resident would take a visiting friend, not the postcard queue.
2. Search separately for a traditional local dish, a neighbourhood market, a historic pub or tavern, and an independent craft or cultural spot. Confirm each with \`search_places\`.
3. Reject chains, hotel restaurants, and venues whose appeal is a view, a costume, or a tour-bus stop.
4. Tag every save with \`local-favourite\` and \`hidden-gem\`. Add the cuisine slug when the kitchen is a national or regional cuisine, and the place type (\`restaurant\`, \`pub\`, \`cafe\`, \`bar\`) when it fits.
5. Icon: a cuisine slug when the food is that cuisine, \`pub\` for a historic tavern, \`street-food\` for a market stall, \`hidden-gem\` only when nothing more specific is true.
6. Save 6 places. The note should name the neighbourhood, the dish or drink to order, and the famous alternative you skipped.`,
        params,
      ),
  },
  {
    slug: "museums-and-culture",
    title: "Museums & Culture",
    shortLabel: "Museums & culture",
    icon: "museum",
    description: "Museums, galleries, and historic sites, with what not to miss and whether to book.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Museums & Culture",
        `Find standout museums, art galleries, historic sites, and cultural landmarks in ${city(params)}.`,
        `## Steps

1. Search for one major museum, one smaller gallery or house museum, and one historic site or cultural landmark. Confirm each with \`search_places\`.
2. Use \`icon: "museum"\` for museums and galleries. Use \`icon: "viewpoint"\` only when the landmark is primarily a view. A historic interior stays \`museum\`.
3. Tags when true: \`iconic\`, \`booking-needed\`, \`quiet-intimate\`. Add \`kid-friendly\` only when children are genuinely welcome, not merely admitted.
4. In \`research_notes\`, say what not to miss, a typical visit length, and whether timed tickets or a booking are needed. Do not invent a ticket price.
5. Save 4–6. Skip a site that is only a photo stop with nothing to see inside.`,
        params,
      ),
  },
  {
    slug: "family-and-kids",
    title: "Family & Kids",
    shortLabel: "Family & kids",
    icon: "family",
    description: "Places children actually enjoy, and that parents are happy to be in too.",
    scope: "all",
    renderPlaybookMarkdown: (params) =>
      frame(
        "Family & Kids",
        `Find places in ${city(params)} that children genuinely enjoy and parents can enjoy with them: interactive museums, science or discovery centres, parks and playgrounds, wildlife or aquariums, boat or train rides, and relaxed kid-friendly restaurants.`,
        `## Steps

1. Read \`companions\` and \`children\` on the taste profile, and pick for those ages unless the request names others. If they are travelling without children, say so and keep the list short.
2. Search each kind separately and confirm with \`search_places\`. Prefer hands-on over a gallery that only tolerates children.
3. Icons: \`museum\`, \`science\`, \`playground\`, \`park\`, \`animals\`, \`aquarium\`, \`theme-park\`, \`arcade\`, \`swimming\`, \`boat\`, or \`workshop\`, and \`restaurant\` for a meal. Add \`family\` to the \`pin_mix\`: about half for somewhere made for children, a quarter for somewhere that simply suits them. A cuisine slug can replace \`restaurant\` when the food is that cuisine.
4. Every save includes the tag \`kid-friendly\`. Add \`iconic\`, \`outdoor-seating\`, \`lunch\`, or \`booking-needed\` when they are true.
5. Save 5–7. The note should say the age it suits, how long to stay, and why a parent would choose it rather than endure it.`,
        params,
      ),
  },
  {
    slug: "fill-filtered-spots",
    title: "Dynamic Filter Fill",
    shortLabel: "Fill these filters",
    icon: "search",
    description: "Find places that match every active filter and pin them so they show up.",
    scope: "all",
    renderPlaybookMarkdown: (params) => {
      const filters = params?.filters ?? [];
      const cuisine = filters.map((tag) => cuisineIcon(tag)).find(Boolean);
      const filterText = filters.length ? filters.map((tag) => `\`${tag}\` (${tagLabel(tag)})`).join(", ") : "the filters named in the user's message";
      const price = params?.priceLevel ? `\`price_level: ${params.priceLevel}\` (${"£".repeat(params.priceLevel)}).` : "No price filter was set.";
      const iconRule = cuisine
        ? `A cuisine filter is active. Set \`icon: "${cuisine.id}"\` on every place that is actually that cuisine.`
        : "No cuisine filter is active. Pick the most specific icon: \`cocktail-bar\` for great cocktails, \`wine-bar\` for wine, \`steak\`, \`vegan\`, \`coffee\`, \`bakery\`, or \`fine-dining\` before you fall back to \`restaurant\`.";
      return frame(
        "Dynamic Filter Fill",
        `Find 5–8 high-confidence places in ${city(params)} that match every selected filter. A place that misses one tag does not count.`,
        `## Filters

Match all of: ${filterText}.
${price}

## Steps

1. Call \`list_places\` with these tags. If some already match, only fill the gap up to 5–8 total.
2. \`search_places\` with a query that names every filter, in ${city(params)}. Read the result. Drop anything you cannot defend against the full filter list.
3. ${iconRule}
4. On \`add_place\` or \`bulk_add_places\`, set \`tags\` to every active filter plus the other true slugs (\`restaurant\`, \`bar\`, \`dinner\`, \`drinks\`, and so on). The new pins must appear when the user turns those same filters on. Filters are AND.
5. Set \`price_level\` inside 1–4, and equal to the requested level when one was given.
6. Notes stay specific: why it satisfies each filter, what to order, and whether to book.`,
        params,
      );
    },
  },
];

export function listPlaybookSummaries() {
  return PLAYBOOKS.map((playbook) => ({
    slug: playbook.slug,
    title: playbook.title,
    description: playbook.description,
    scope: playbook.scope,
  }));
}

export function renderPlaybook(slug: string, params?: PlaybookParams): string | null {
  const playbook = findPlaybook(slug);
  if (!playbook) return null;
  return playbook.renderPlaybookMarkdown(playbookParamsFrom(params ?? {}));
}
