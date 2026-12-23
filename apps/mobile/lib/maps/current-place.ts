import * as Location from "expo-location";

import type { CurrentPlace } from "@/lib/maps/local-map";

/** Where the person is now. Only shows the permission prompt when `ask` is true. */
export async function readCurrentPlace(ask: boolean): Promise<CurrentPlace | null> {
  try {
    const permission = ask
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const position =
      (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 })) ??
      (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const { latitude: lat, longitude: lng } = position.coords;
    const [address] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }).catch(() => []);
    return { lat, lng, city: address?.city ?? address?.subregion ?? null };
  } catch {
    return null;
  }
}
