import { distanceMeters } from "@/lib/domain/text";
import type { PlaceSearchResult } from "@/lib/domain/types";

export type DemoCity = "tulum" | "edinburgh";

export type DemoListKey =
  | "food"
  | "vegan"
  | "mezcal"
  | "coffee"
  | "sights"
  | "beaches"
  | "books"
  | "pubs"
  | "walks";

export interface DemoPlace {
  key: string;
  city: DemoCity;
  list: DemoListKey;
  saved: boolean;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating: number;
  userRatingsTotal: number;
  priceLevel: string;
  weekdayHours: string[];
  icon?: string | null;
  tags: string[];
  researchNotes: string;
  personalNotes?: string;
  visited?: boolean;
  visitedOn?: string;
  isFavorite?: boolean;
}

const dinner = [
  "Monday: 5:30 – 10:30 PM",
  "Tuesday: 5:30 – 10:30 PM",
  "Wednesday: 5:30 – 10:30 PM",
  "Thursday: 5:30 – 10:30 PM",
  "Friday: 5:30 – 11:00 PM",
  "Saturday: 5:30 – 11:00 PM",
  "Sunday: 5:30 – 10:00 PM",
];

const cafe = [
  "Monday: 8:00 AM – 4:00 PM",
  "Tuesday: 8:00 AM – 4:00 PM",
  "Wednesday: 8:00 AM – 4:00 PM",
  "Thursday: 8:00 AM – 4:00 PM",
  "Friday: 8:00 AM – 5:00 PM",
  "Saturday: 8:00 AM – 5:00 PM",
  "Sunday: 8:00 AM – 3:00 PM",
];

const daylight = [
  "Monday: 8:00 AM – 5:00 PM",
  "Tuesday: 8:00 AM – 5:00 PM",
  "Wednesday: 8:00 AM – 5:00 PM",
  "Thursday: 8:00 AM – 5:00 PM",
  "Friday: 8:00 AM – 5:00 PM",
  "Saturday: 8:00 AM – 5:00 PM",
  "Sunday: 8:00 AM – 5:00 PM",
];

export const DEMO_PLACES: DemoPlace[] = [
  {
    key: "demo:tulum-ruins",
    city: "tulum",
    list: "sights",
    saved: true,
    name: "Tulum Archaeological Zone",
    address: "Carretera Tulum-Boca Paila, Tulum, Quintana Roo",
    lat: 20.21505,
    lng: -87.42896,
    rating: 4.6,
    userRatingsTotal: 91240,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: daylight,
    tags: ["ruins", "sea cliff", "morning"],
    researchNotes:
      "Go at opening. The cliff path is the point, not the interior temples. Weekday mornings are the only time the site feels like a ruin instead of a queue. Bring cash for the entrance and water; there is almost no shade once you are inside.",
    personalNotes: "Arrived at open. The sea side of the path was empty for about twenty minutes.",
    visited: true,
    visitedOn: "2026-03-16",
    isFavorite: true,
  },
  {
    key: "demo:playa-paraiso",
    city: "tulum",
    list: "beaches",
    saved: true,
    name: "Playa Paraiso",
    address: "Zona Hotelera, Tulum, Quintana Roo",
    lat: 20.1897,
    lng: -87.4436,
    rating: 4.5,
    userRatingsTotal: 6400,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: daylight,
    tags: ["swim", "public beach"],
    researchNotes:
      "A public beach with club service if you want it and a free stretch if you do not. The swim is better here than in town. Go after the ruins, before the afternoon wind picks up.",
    personalNotes: "Swam, skipped the daybed.",
    visited: true,
    visitedOn: "2026-03-16",
  },
  {
    key: "demo:hartwood",
    city: "tulum",
    list: "food",
    saved: true,
    name: "Hartwood",
    address: "Carr. Tulum-Boca Paila, Tulum, Quintana Roo",
    lat: 20.1996,
    lng: -87.4514,
    rating: 4.5,
    userRatingsTotal: 4800,
    priceLevel: "PRICE_LEVEL_EXPENSIVE",
    weekdayHours: dinner,
    icon: "seafood",
    tags: ["seafood", "dinner", "great-cocktails"],
    researchNotes:
      "Wood-fired kitchen in the jungle. They do not take reservations; the line forms late afternoon. Order the vegetable dishes even if you came for fish. One night is enough. It is loud, dark, and worth the wait once.",
    personalNotes: "The beets were the dish. Waited about forty minutes.",
    visited: true,
    visitedOn: "2026-03-16",
  },
  {
    key: "demo:gran-cenote",
    city: "tulum",
    list: "sights",
    saved: true,
    name: "Gran Cenote",
    address: "Carretera Tulum-Cobá, Tulum, Quintana Roo",
    lat: 20.2465,
    lng: -87.4638,
    rating: 4.6,
    userRatingsTotal: 15200,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: daylight,
    tags: ["cenote", "swim", "snorkel"],
    researchNotes:
      "The easiest beautiful cenote from town, which means it fills by mid-morning. Snorkel the cavern side if you are comfortable, then leave. Reef-safe sunscreen only, and they do check. Combine it with a coffee back in town, not a second cenote.",
  },
  {
    key: "demo:kibok",
    city: "tulum",
    list: "coffee",
    saved: true,
    name: "Ki'bok Coffee",
    address: "Avenida Tulum, Tulum, Quintana Roo",
    lat: 20.2116,
    lng: -87.4625,
    rating: 4.6,
    userRatingsTotal: 890,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: cafe,
    tags: ["coffee", "shade", "town"],
    researchNotes:
      "The town coffee stop that is actually about coffee. Sit outside if there is a table. Use it as the reset between a cenote morning and a late lunch, not as a laptop office.",
  },
  {
    key: "demo:gitano",
    city: "tulum",
    list: "mezcal",
    saved: true,
    name: "Gitano",
    address: "Carretera Tulum-Boca Paila, Tulum, Quintana Roo",
    lat: 20.2038,
    lng: -87.4455,
    rating: 4.3,
    userRatingsTotal: 2100,
    priceLevel: "PRICE_LEVEL_EXPENSIVE",
    weekdayHours: dinner,
    tags: ["mezcal", "night", "jungle"],
    researchNotes:
      "Go for one mezcal and the garden, not a full tasting menu night. Arrive before the music gets loud if you want to talk. The list is the reason to be here; ask for something smoky and not on the cocktail menu.",
  },
  {
    key: "demo:raw-love",
    city: "tulum",
    list: "vegan",
    saved: true,
    name: "Raw Love",
    address: "Avenida Tulum, Tulum, Quintana Roo",
    lat: 20.2052,
    lng: -87.4472,
    rating: 4.4,
    userRatingsTotal: 3200,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: cafe,
    tags: ["vegan", "bowls", "casual"],
    researchNotes:
      "The reliable vegan meal when you do not want a scene. Bowls and juices, fast, in town. Better at lunch than as a dinner plan. Skip it if you already ate a large breakfast.",
    personalNotes: "Lunch after the beach. The green bowl was enough.",
    visited: true,
    visitedOn: "2026-03-18",
  },
  {
    key: "demo:matcha-mama",
    city: "tulum",
    list: "vegan",
    saved: true,
    name: "Matcha Mama",
    address: "Zona Hotelera, Tulum, Quintana Roo",
    lat: 20.1322,
    lng: -87.4646,
    rating: 4.3,
    userRatingsTotal: 1800,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: cafe,
    tags: ["vegan", "beach road", "breakfast"],
    researchNotes:
      "Beach-road breakfast with a line that looks worse than it is. Order the savory plate, not only the matcha. Go on the morning you are already heading south, otherwise the drive is the whole outing.",
  },
  {
    key: "demo:burrito-amor",
    city: "tulum",
    list: "food",
    saved: true,
    name: "Burrito Amor",
    address: "Avenida Tulum, Tulum, Quintana Roo",
    lat: 20.2119,
    lng: -87.4586,
    rating: 4.5,
    userRatingsTotal: 2700,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: cafe,
    tags: ["casual", "lunch", "town"],
    researchNotes:
      "The unfussy lunch. Useful on the last morning when you are done with reservations and beach clubs. Eat it in the shade and then walk, do not build a night around it.",
  },
  {
    key: "demo:papaya-playa",
    city: "tulum",
    list: "beaches",
    saved: true,
    name: "Papaya Playa Project",
    address: "Tulum Beach Road, Tulum, Quintana Roo",
    lat: 20.1556,
    lng: -87.4518,
    rating: 4.2,
    userRatingsTotal: 5400,
    priceLevel: "PRICE_LEVEL_EXPENSIVE",
    weekdayHours: daylight,
    tags: ["beach club", "long lunch"],
    researchNotes:
      "Choose this if you want one dressed-up beach afternoon, not if you want a quiet swim. Minimum spend is the real price of the chair. Go once, stay through the late light, and do not book a second club the same trip.",
  },
  {
    key: "demo:arca",
    city: "tulum",
    list: "food",
    saved: false,
    name: "Arca",
    address: "Avenida Tulum, Tulum, Quintana Roo",
    lat: 20.2122,
    lng: -87.4568,
    rating: 4.6,
    userRatingsTotal: 980,
    priceLevel: "PRICE_LEVEL_EXPENSIVE",
    weekdayHours: dinner,
    tags: ["tasting", "dinner", "town"],
    researchNotes:
      "The sit-down counterpoint to Hartwood. Smaller, more composed, in town. Book it if the trip needs one reservation. Do not do it the same night as a beach-road mezcal bar.",
  },
  {
    key: "demo:honorio",
    city: "tulum",
    list: "food",
    saved: false,
    name: "Taqueria Honorio",
    address: "Avenida Tulum, Tulum, Quintana Roo",
    lat: 20.2104,
    lng: -87.4648,
    rating: 4.6,
    userRatingsTotal: 4100,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: dinner,
    tags: ["tacos", "late", "local"],
    researchNotes:
      "Tacos after everything else closes its attitude. Go late, order more al pastor than you think, and stand. This is the meal that keeps the trip from becoming only beach clubs.",
  },
  {
    key: "demo:castle",
    city: "edinburgh",
    list: "sights",
    saved: true,
    name: "Edinburgh Castle",
    address: "Castlehill, Edinburgh",
    lat: 55.9486,
    lng: -3.1999,
    rating: 4.6,
    userRatingsTotal: 120400,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: daylight,
    tags: ["castle", "view", "ticket"],
    researchNotes:
      "Book a timed ticket and go at open. The views over the firth are the exhibit. An hour and a half is enough unless you read every panel. Walk down the Royal Mile afterward instead of taking a bus back.",
    personalNotes: "Windy, worth the ramparts. Left before the gift shop.",
    visited: true,
    visitedOn: "2026-01-12",
    isFavorite: true,
  },
  {
    key: "demo:arthurs-seat",
    city: "edinburgh",
    list: "walks",
    saved: true,
    name: "Arthur's Seat",
    address: "Holyrood Park, Edinburgh",
    lat: 55.9441,
    lng: -3.1618,
    rating: 4.8,
    userRatingsTotal: 42000,
    priceLevel: "PRICE_LEVEL_FREE",
    weekdayHours: daylight,
    tags: ["hike", "view", "sunrise"],
    researchNotes:
      "The walk that makes the city make sense. Take the Radical Road side if you want it quieter, and turn around if the wind is mean at the top. Clear mornings only. A grey day is a better day for bookshops.",
    personalNotes: "Went up in a break in the weather. The city looked small.",
    visited: true,
    visitedOn: "2026-02-02",
  },
  {
    key: "demo:bow-bar",
    city: "edinburgh",
    list: "pubs",
    saved: true,
    name: "The Bow Bar",
    address: "80 West Bow, Edinburgh",
    lat: 55.94955,
    lng: -3.1938,
    rating: 4.6,
    userRatingsTotal: 3100,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: dinner,
    tags: ["whisky", "pub", "old town"],
    researchNotes:
      "A small whisky bar that still behaves like a pub. One drink, standing if you have to. Ask what is open rather than reading the whole wall. Go late afternoon, before the dinner crush on Victoria Street.",
    personalNotes: "One dram, no table. Would go back first.",
    visited: true,
    visitedOn: "2026-01-18",
  },
  {
    key: "demo:calton-hill",
    city: "edinburgh",
    list: "walks",
    saved: true,
    name: "Calton Hill",
    address: "Calton Hill, Edinburgh",
    lat: 55.9552,
    lng: -3.1826,
    rating: 4.7,
    userRatingsTotal: 28000,
    priceLevel: "PRICE_LEVEL_FREE",
    weekdayHours: daylight,
    tags: ["sunset", "view", "short walk"],
    researchNotes:
      "The short walk for a sunset when Arthur's Seat is too much. Fifteen minutes from the east end. The monuments are the foreground, the castle is the view. Stay through the blue hour if the wind allows.",
    visited: true,
    visitedOn: "2026-04-03",
  },
  {
    key: "demo:milkman",
    city: "edinburgh",
    list: "coffee",
    saved: true,
    name: "The Milkman",
    address: "7 Cockburn Street, Edinburgh",
    lat: 55.9498,
    lng: -3.1905,
    rating: 4.5,
    userRatingsTotal: 1400,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: cafe,
    tags: ["coffee", "old town"],
    researchNotes:
      "Tiny, serious coffee on the way down from the Royal Mile. There is rarely a seat. Order and walk toward the bridges. Better than using a chain as a meeting point.",
  },
  {
    key: "demo:golden-hare",
    city: "edinburgh",
    list: "books",
    saved: true,
    name: "Golden Hare Books",
    address: "St Stephen Street, Stockbridge, Edinburgh",
    lat: 55.9594,
    lng: -3.2094,
    rating: 4.8,
    userRatingsTotal: 760,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: cafe,
    tags: ["books", "stockbridge"],
    researchNotes:
      "The bookshop to pair with a Stockbridge walk, not a dash from the station. Staff picks are the table to trust. Leave time for the street afterward; the shop is the excuse to be in the neighborhood.",
  },
  {
    key: "demo:botanics",
    city: "edinburgh",
    list: "walks",
    saved: true,
    name: "Royal Botanic Garden",
    address: "Arboretum Place, Edinburgh",
    lat: 55.9652,
    lng: -3.2096,
    rating: 4.7,
    userRatingsTotal: 22000,
    priceLevel: "PRICE_LEVEL_FREE",
    weekdayHours: daylight,
    tags: ["garden", "glasshouses", "quiet"],
    researchNotes:
      "Free to enter the garden, ticketed for the glasshouses. Go when the Old Town feels crowded. The east gate is the calm entrance. An hour is a walk; two hours is a morning.",
  },
  {
    key: "demo:devils-advocate",
    city: "edinburgh",
    list: "pubs",
    saved: true,
    name: "The Devil's Advocate",
    address: "9 Advocate's Close, Edinburgh",
    lat: 55.9497,
    lng: -3.1922,
    rating: 4.4,
    userRatingsTotal: 4500,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: dinner,
    icon: "wine-bar",
    tags: ["wine-bar", "great-cocktails", "date-night", "drinks"],
    researchNotes:
      "Down a close, which is the appeal and the reason it is easy to miss. More room than the Bow Bar, so use it when you are more than two people. One round, then back into the close before you settle in for the night.",
  },
  {
    key: "demo:camera-obscura",
    city: "edinburgh",
    list: "sights",
    saved: true,
    name: "Camera Obscura",
    address: "Castlehill, Edinburgh",
    lat: 55.9489,
    lng: -3.1955,
    rating: 4.3,
    userRatingsTotal: 19000,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: daylight,
    tags: ["rainy day", "family", "view"],
    researchNotes:
      "A rainy-day castle alternative on the same hill. The rooftop view is the grown-up reason to go. Skip it on a clear morning you could spend outside. Good for an hour, not a half day.",
  },
  {
    key: "demo:lowdown",
    city: "edinburgh",
    list: "coffee",
    saved: true,
    name: "Lowdown Coffee",
    address: "40 George Street, Edinburgh",
    lat: 55.9546,
    lng: -3.1912,
    rating: 4.4,
    userRatingsTotal: 620,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: cafe,
    tags: ["coffee", "new town"],
    researchNotes:
      "New Town coffee when you are already on George Street. Less romantic than the Old Town shops, more likely to have a seat. Use it before the botanics, not as a destination of its own.",
  },
  {
    key: "demo:fortitude",
    city: "edinburgh",
    list: "coffee",
    saved: false,
    name: "Fortitude Coffee",
    address: "York Place, Edinburgh",
    lat: 55.9575,
    lng: -3.1968,
    rating: 4.6,
    userRatingsTotal: 1100,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: cafe,
    tags: ["coffee", "bakery"],
    researchNotes:
      "The coffee to add if The Milkman had no seats, which it will not. A short walk from St Andrew Square. Pair it with a lap of Calton Hill rather than a sit-down brunch.",
  },
  {
    key: "demo:armchair",
    city: "edinburgh",
    list: "books",
    saved: false,
    name: "Armchair Books",
    address: "West Port, Edinburgh",
    lat: 55.9474,
    lng: -3.1992,
    rating: 4.7,
    userRatingsTotal: 1500,
    priceLevel: "PRICE_LEVEL_INEXPENSIVE",
    weekdayHours: cafe,
    tags: ["used books", "old town"],
    researchNotes:
      "Stacked used books, easy to lose an hour. Go when you want to browse without a recommendation. It is the opposite of Golden Hare and belongs on a different day.",
  },
  {
    key: "demo:hendersons",
    city: "edinburgh",
    list: "vegan",
    saved: true,
    name: "Hendersons",
    address: "94 Hanover Street, Edinburgh",
    lat: 55.9558,
    lng: -3.1965,
    rating: 4.4,
    userRatingsTotal: 2100,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: dinner,
    icon: "vegan",
    tags: ["vegan", "great-cocktails", "dinner", "restaurant"],
    researchNotes:
      "A long-running vegetarian room in the New Town. Useful when the table wants plants and a proper drink, not a compromise salad. Book if you are more than two.",
  },
  {
    key: "demo:witchery",
    city: "edinburgh",
    list: "food",
    saved: true,
    name: "The Witchery",
    address: "Castlehill, Edinburgh",
    lat: 55.9487,
    lng: -3.1956,
    rating: 4.5,
    userRatingsTotal: 6800,
    priceLevel: "PRICE_LEVEL_VERY_EXPENSIVE",
    weekdayHours: dinner,
    icon: "steak",
    tags: ["steak", "great-cocktails", "dinner", "date-night"],
    researchNotes:
      "The castle-hill dining room for a steak and a serious cocktail. It is a celebration, not a weeknight. Ask for a table away from the tour groups on the stair.",
  },
  {
    key: "demo:el-cartel",
    city: "edinburgh",
    list: "food",
    saved: true,
    name: "El Cartel",
    address: "64 Thistle Street, Edinburgh",
    lat: 55.9544,
    lng: -3.2002,
    rating: 4.5,
    userRatingsTotal: 2400,
    priceLevel: "PRICE_LEVEL_MODERATE",
    weekdayHours: dinner,
    icon: "mexican",
    tags: ["mexican", "restaurant", "bar", "great-cocktails", "dinner"],
    researchNotes:
      "Mexican food and a proper bar in the New Town. The pin is a taco so it reads at a glance among the pubs. Go for tacos and a cocktail, not a quiet table.",
  },
];

export function demoPlacesForCity(city: DemoCity): DemoPlace[] {
  return DEMO_PLACES.filter((place) => place.city === city);
}

export function findDemoPlace(key: string): DemoPlace | undefined {
  return DEMO_PLACES.find((place) => place.key === key);
}

export function nearestDemoPlace(lat: number, lng: number, radiusMeters: number): PlaceSearchResult | null {
  let best: { place: DemoPlace; distance: number } | null = null;
  for (const place of DEMO_PLACES) {
    const distance = distanceMeters({ lat, lng }, place);
    if (distance > radiusMeters) continue;
    if (!best || distance < best.distance) best = { place, distance };
  }
  return best ? toSearchResult(best.place) : null;
}

/** Unsaved catalog spots drawn as base-map POIs when Google Maps is not configured. */
export function demoMapPois(
  center: { lat: number; lng: number },
  savedIds: ReadonlySet<string>,
): { id: string; name: string; lat: number; lng: number }[] {
  return DEMO_PLACES.filter((place) => !place.saved && !savedIds.has(place.key) && distanceMeters(center, place) <= 40000)
    .slice(0, 8)
    .map((place) => ({ id: place.key, name: place.name, lat: place.lat, lng: place.lng }));
}

export function searchDemoCatalog(input: {
  query: string;
  lat?: number;
  lng?: number;
  radiusMeters?: number;
  minRating?: number;
  includedType?: string;
  maxResults?: number;
}): PlaceSearchResult[] {
  const tokens = input.query.toLowerCase().split(/\s+/).filter(Boolean);
  let rows = DEMO_PLACES.filter((place) => {
    const haystack = [place.name, place.address, place.city, place.list, place.researchNotes, ...place.tags]
      .join(" ")
      .toLowerCase();
    return tokens.every((token) => haystack.includes(token));
  });
  if (input.minRating != null) rows = rows.filter((place) => place.rating >= input.minRating!);
  if (input.includedType) {
    const type = input.includedType.toLowerCase();
    rows = rows.filter(
      (place) =>
        place.list.includes(type) ||
        place.name.toLowerCase().includes(type) ||
        place.tags.some((tag) => tag.includes(type)),
    );
  }
  if (input.lat != null && input.lng != null) {
    const origin = { lat: input.lat, lng: input.lng };
    const radius = input.radiusMeters ?? 60000;
    rows = rows
      .map((place) => ({ place, distance: distanceMeters(origin, place) }))
      .filter((item) => item.distance <= radius)
      .sort((a, b) => a.distance - b.distance)
      .map((item) => item.place);
  }
  return rows.slice(0, input.maxResults ?? 8).map(toSearchResult);
}

export function toSearchResult(place: DemoPlace): PlaceSearchResult {
  return {
    googlePlaceId: place.key,
    name: place.name,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    rating: place.rating,
    userRatingsTotal: place.userRatingsTotal,
    priceLevel: place.priceLevel,
    weekdayHours: place.weekdayHours,
    openNow: null,
    website: null,
    phone: null,
    googleMapsUrl: null,
    types: place.tags,
    city: place.city.charAt(0).toUpperCase() + place.city.slice(1),
    source: "demo",
  };
}
