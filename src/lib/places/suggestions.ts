import "server-only";

import type { TripType } from "@/lib/domain/types";
import { searchPlaces } from "@/lib/google/places";
import { allowBackgroundCall } from "@/lib/places/allowance";
import { placesApiKey } from "@/lib/env";

export interface PlaceSuggestion {
  name: string;
  google_place_id: string | null;
  address: string | null;
  lat: number;
  lng: number;
  rating: number | null;
  user_rating_count: number | null;
  summary: string;
  icon: string;
  tags: string[];
}

const ROME_SIGHTS: PlaceSuggestion[] = [
  place("Colosseum", 41.8902, 12.4922, "Piazza del Colosseo, Rome", 4.8, 420000, "The amphitheatre at the centre of ancient Rome.", "museum", ["iconic", "booking-needed"]),
  place("Pantheon", 41.8986, 12.4769, "Piazza della Rotonda, Rome", 4.8, 310000, "The best-preserved temple in the old city, and still a working church.", "museum", ["iconic"]),
  place("Vatican Museums", 41.9065, 12.4536, "Viale Vaticano, Rome", 4.6, 280000, "The long galleries and the Sistine Chapel. Book a timed entry.", "museum", ["iconic", "booking-needed"]),
  place("Trevi Fountain", 41.9009, 12.4833, "Piazza di Trevi, Rome", 4.7, 350000, "The baroque fountain everyone walks past at least once.", "viewpoint", ["iconic"]),
  place("Roman Forum", 41.8925, 12.4853, "Via della Salara Vecchia, Rome", 4.7, 160000, "The ruins between the Colosseum and the Capitoline.", "museum", ["iconic"]),
  place("Piazza Navona", 41.8992, 12.4731, "Piazza Navona, Rome", 4.7, 140000, "The long square of fountains, best early or after dinner.", "viewpoint", ["iconic"]),
];

const CATALOG: Record<string, Partial<Record<TripType | "default", PlaceSuggestion[]>>> = {
  rome: {
    default: ROME_SIGHTS,
    beach: [
      place("Sperlonga", 41.26, 13.43, "Sperlonga, Lazio", 4.6, 12000, "A whitewashed beach town and a sandy cove south of Rome.", "beach", ["iconic", "beach"]),
      place("Santa Marinella", 42.033, 11.852, "Santa Marinella", 4.3, 4000, "The nearest easy swim from the city.", "beach", ["beach"]),
      place("Ostia", 41.7306, 12.2767, "Ostia, Rome", 4.2, 8000, "The city's own beach, straightforward rather than pretty.", "beach", ["beach"]),
      place("San Felice Circeo", 41.235, 13.09, "San Felice Circeo", 4.5, 5000, "A promontory, a beach, and a national park in one stop.", "beach", ["beach", "park"]),
    ],
    "food-wine": [
      place("Testaccio Market", 41.8766, 12.4756, "Via Lorenzo Ghiberti, Rome", 4.4, 18000, "The neighbourhood market for lunch, not a souvenir hall.", "restaurant", ["iconic", "local-favourite", "lunch"]),
      place("Campo de' Fiori", 41.8956, 12.4722, "Campo de' Fiori, Rome", 4.3, 90000, "Morning market, evening square. Eat nearby, not in the middle.", "restaurant", ["iconic", "market"]),
      place("Mercato di Campagna Amica", 41.901, 12.501, "Circo Massimo, Rome", 4.5, 3000, "A weekend farmers' market by the circus.", "restaurant", ["local-favourite", "market"]),
      place("Trastevere", 41.889, 12.469, "Trastevere, Rome", 4.6, 50000, "The neighbourhood for a long dinner away from the forum.", "restaurant", ["local-favourite", "dinner"]),
    ],
    family: [
      place("Villa Borghese", 41.9142, 12.4922, "Villa Borghese, Rome", 4.7, 70000, "The park above the centre: boats, bikes, and room to run.", "park", ["iconic", "kid-friendly", "park"]),
      place("Bioparco", 41.915, 12.486, "Viale del Giardino Zoologico, Rome", 4.2, 20000, "The city zoo inside Villa Borghese.", "activity", ["kid-friendly"]),
      place("Explora Children's Museum", 41.916, 12.474, "Via Flaminia, Rome", 4.3, 4000, "A hands-on museum for younger children. Book ahead.", "museum", ["kid-friendly", "booking-needed", "museum"]),
      place("Colosseum", 41.8902, 12.4922, "Piazza del Colosseo, Rome", 4.8, 420000, "The one ruin that still feels like a story.", "museum", ["iconic", "kid-friendly", "booking-needed"]),
    ],
  },
  florence: {
    default: [
      place("Florence Cathedral", 43.7731, 11.256, "Piazza del Duomo, Florence", 4.8, 180000, "The dome. Climb it if the queue is moving.", "viewpoint", ["iconic", "booking-needed"]),
      place("Uffizi Gallery", 43.7687, 11.2553, "Piazzale degli Uffizi, Florence", 4.7, 90000, "The painting gallery. Timed tickets are the difference.", "museum", ["iconic", "booking-needed"]),
      place("Ponte Vecchio", 43.768, 11.2531, "Ponte Vecchio, Florence", 4.7, 120000, "The bridge of shops. Walk it, then leave the jewellery windows.", "viewpoint", ["iconic"]),
      place("Piazzale Michelangelo", 43.7629, 11.265, "Piazzale Michelangelo, Florence", 4.8, 140000, "The terrace above the river, best late in the day.", "viewpoint", ["iconic"]),
      place("Boboli Gardens", 43.762, 11.249, "Piazza de' Pitti, Florence", 4.5, 40000, "The shaded gardens behind the Pitti Palace.", "park", ["iconic", "park"]),
      place("Galleria dell'Accademia", 43.7768, 11.2586, "Via Ricasoli, Florence", 4.7, 50000, "David, and not much else you need. Book the time.", "museum", ["iconic", "booking-needed"]),
    ],
    "food-wine": [
      place("Mercato Centrale", 43.7765, 11.253, "Piazza del Mercato Centrale, Florence", 4.3, 80000, "The upstairs hall for a quick proper lunch.", "restaurant", ["iconic", "lunch"]),
      place("Sant'Ambrogio Market", 43.7706, 11.2665, "Piazza Sant'Ambrogio, Florence", 4.4, 6000, "The local market, quieter than the central one.", "restaurant", ["local-favourite", "market"]),
      place("Enoteca Pitti Gola e Cantina", 43.7655, 11.2498, "Piazza de' Pitti, Florence", 4.5, 2000, "A small wine bar facing the palace.", "wine-bar", ["wine-bar", "local-favourite"]),
      place("All'Antico Vinaio", 43.768, 11.256, "Via dei Neri, Florence", 4.4, 40000, "The schiacciata queue. Go early.", "restaurant", ["iconic", "lunch"]),
    ],
    family: [
      place("Boboli Gardens", 43.762, 11.249, "Piazza de' Pitti, Florence", 4.5, 40000, "Space to wander without another gallery.", "park", ["kid-friendly", "park"]),
      place("Piazzale Michelangelo", 43.7629, 11.265, "Piazzale Michelangelo, Florence", 4.8, 140000, "The view, and gelato on the way down.", "viewpoint", ["iconic", "kid-friendly"]),
      place("Museo Leonardo da Vinci", 43.776, 11.252, "Via dei Servi, Florence", 4.2, 8000, "Interactive models rather than a quiet gallery.", "museum", ["kid-friendly", "museum"]),
      place("Ponte Vecchio", 43.768, 11.2531, "Ponte Vecchio, Florence", 4.7, 120000, "An easy landmark between the two banks.", "viewpoint", ["iconic", "kid-friendly"]),
    ],
  },
  naples: {
    default: [
      place("Museo Archeologico Nazionale", 40.8533, 14.2504, "Piazza Museo, Naples", 4.7, 40000, "The statues and mosaics that came out of Pompeii.", "museum", ["iconic", "booking-needed"]),
      place("Castel dell'Ovo", 40.8283, 14.2478, "Via Eldorado, Naples", 4.5, 25000, "The sea castle at the end of the waterfront.", "viewpoint", ["iconic"]),
      place("Spaccanapoli", 40.849, 14.256, "Via Benedetto Croce, Naples", 4.6, 15000, "The straight street that splits the old centre.", "viewpoint", ["iconic", "local-favourite"]),
      place("Cappella Sansevero", 40.8493, 14.2548, "Via Francesco de Sanctis, Naples", 4.7, 20000, "The veiled Christ. Small, and tickets run out.", "museum", ["iconic", "booking-needed"]),
      place("Castel Sant'Elmo", 40.843, 14.239, "Via Tito Angelini, Naples", 4.6, 18000, "The fort above the city, with the whole bay below.", "viewpoint", ["iconic"]),
    ],
  },
};

function place(
  name: string,
  lat: number,
  lng: number,
  address: string,
  rating: number,
  userRatingCount: number,
  summary: string,
  icon: string,
  tags: string[],
): PlaceSuggestion {
  return {
    name,
    google_place_id: null,
    address,
    lat,
    lng,
    rating,
    user_rating_count: userRatingCount,
    summary,
    icon,
    tags,
  };
}

function cityKey(destination: string): string {
  const text = destination.toLowerCase();
  return ["rome", "florence", "naples", "amalfi", "venice", "paris"].find((key) => text.includes(key)) ?? "";
}

function curated(destination: string, tripType: TripType | ""): PlaceSuggestion[] {
  const city = CATALOG[cityKey(destination)];
  if (!city) return [];
  const specific = tripType ? city[tripType] : undefined;
  return (specific ?? city.default ?? []).slice(0, 6);
}

function iconFor(types: string[], tripType: TripType | ""): { icon: string; tags: string[] } {
  const tags = ["iconic"];
  if (types.some((type) => type.includes("museum") || type === "art_gallery")) {
    return { icon: "museum", tags: [...tags, "museum", "booking-needed"] };
  }
  if (types.some((type) => type.includes("beach")) || tripType === "beach") {
    return { icon: "beach", tags: [...tags, "beach"] };
  }
  if (types.some((type) => type.includes("park"))) return { icon: "park", tags: [...tags, "park"] };
  if (tripType === "food-wine" || types.some((type) => type === "restaurant" || type === "food" || type === "bar")) {
    return { icon: tripType === "food-wine" ? "wine-bar" : "restaurant", tags: [...tags, "restaurant"] };
  }
  if (tripType === "family") tags.push("kid-friendly");
  return { icon: "viewpoint", tags };
}

function queryFor(destination: string, tripType: TripType | ""): string {
  if (tripType === "beach") return `best beaches coves and beach clubs in ${destination}`;
  if (tripType === "food-wine") return `famous food markets food halls and wine bars in ${destination}`;
  if (tripType === "family") return `best interactive museums parks and family attractions in ${destination}`;
  if (tripType === "adventure") return `best nature viewpoints hikes and outdoor highlights in ${destination}`;
  return `most iconic landmarks museums and must-see sights in ${destination}`;
}

export async function suggestPlaces(input: {
  userId: string;
  destination: string;
  lat?: number;
  lng?: number;
  tripType?: TripType | "";
}): Promise<PlaceSuggestion[]> {
  const destination = input.destination.trim();
  if (!destination) return [];
  const tripType = input.tripType ?? "";
  if (placesApiKey() && (await allowBackgroundCall(input.userId, "suggestion"))) {
    try {
      const found = await searchPlaces({
        query: queryFor(destination, tripType),
        lat: input.lat,
        lng: input.lng,
        radiusMeters: input.lat != null ? 20000 : undefined,
        maxResults: 6,
      });
      if (found.source === "google" && found.results.length > 0) {
        return found.results.slice(0, 6).map((result) => {
          const style = iconFor(result.types, tripType);
          return {
            name: result.name,
            google_place_id: result.googlePlaceId,
            address: result.address,
            lat: result.lat,
            lng: result.lng,
            rating: result.rating,
            user_rating_count: result.userRatingsTotal,
            summary: `${result.name} is one of the places worth crossing ${destination} for.`,
            icon: style.icon,
            tags: style.tags,
          };
        });
      }
    } catch {
      // The curated list still answers when Places is unavailable.
    }
  }
  return curated(destination, tripType);
}
