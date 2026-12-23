import * as SecureStore from "expo-secure-store";

const lastKey = (userId: string) => `viamx.lastLocal.${userId}`;
const declinedKey = (userId: string) => `viamx.declinedCity.${userId}`;

export function readLastLocalMap(userId: string): Promise<string | null> {
  return SecureStore.getItemAsync(lastKey(userId)).catch(() => null);
}

export function saveLastLocalMap(userId: string, mapId: string): void {
  void SecureStore.setItemAsync(lastKey(userId), mapId).catch(() => undefined);
}

export function readDeclinedCity(userId: string): Promise<string | null> {
  return SecureStore.getItemAsync(declinedKey(userId)).catch(() => null);
}

export function saveDeclinedCity(userId: string, city: string): void {
  void SecureStore.setItemAsync(declinedKey(userId), city).catch(() => undefined);
}
