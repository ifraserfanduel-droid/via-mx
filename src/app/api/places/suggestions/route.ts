import { connection } from "next/server";

import type { TripType } from "@/lib/domain/types";
import { suggestPlaces } from "@/lib/places/suggestions";
import { TRIP_TYPES } from "@/lib/profile/model";

export async function GET(request: Request) {
  await connection();
  const url = new URL(request.url);
  const destination = url.searchParams.get("destination")?.trim() ?? "";
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  const requested = url.searchParams.get("tripType")?.trim() ?? "";
  const tripType = (TRIP_TYPES as readonly string[]).includes(requested) ? (requested as TripType) : "";
  if (!destination) return Response.json({ error: "Add a destination." }, { status: 400 });
  const suggestions = await suggestPlaces({
    destination,
    lat: Number.isFinite(lat) ? lat : undefined,
    lng: Number.isFinite(lng) ? lng : undefined,
    tripType,
  });
  return Response.json({ destination, tripType: tripType || null, suggestions });
}
