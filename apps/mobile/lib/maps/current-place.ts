import * as Location from "expo-location";

import { withTimeout } from "@/lib/ai/with-timeout";
import type { CurrentPlace } from "@/lib/maps/local-map";

/** A phone indoors can search for a position forever. */
const FIND_MS = 12_000;

/** The phone's own name for the city or town at a point. */
export async function cityNameAt(lat: number, lng: number): Promise<string | null> {
  const [address] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).catch(() => []);
  return address?.city ?? address?.subregion ?? null;
}

/**
 * Where the person is now. "always" may show the permission prompt; "if-new" only shows it to
 * someone who has never answered it, so a refusal is not questioned at every launch.
 */
export async function readCurrentPlace(ask: "always" | "if-new"): Promise<CurrentPlace | null> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    const mayAsk = ask === "always" || current.status === Location.PermissionStatus.UNDETERMINED;
    const permission = current.granted || !mayAsk ? current : await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const recent = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    // Android offers to turn location on when a position is asked for: only when the person asked to be found.
    if (!recent && ask === "if-new" && !(await Location.hasServicesEnabledAsync())) return null;
    const position =
      recent ??
      (await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: ask === "always" }),
        FIND_MS,
        null,
      ));
    if (!position) return null;
    const { latitude: lat, longitude: lng } = position.coords;
    return { lat, lng, city: await cityNameAt(lat, lng) };
  } catch {
    return null;
  }
}
