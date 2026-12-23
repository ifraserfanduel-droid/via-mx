export const NEW_FOR_MS = 24 * 60 * 60 * 1000;

/** Short form of a place id, so the remembered list stays within secure storage limits. */
export function seenKey(id: string): string {
  return id.slice(0, 8);
}

export function isNewPlace(place: { id: string; createdAt: string }, seen: ReadonlySet<string>, now: number): boolean {
  const age = now - Date.parse(place.createdAt);
  return age < NEW_FOR_MS && !seen.has(seenKey(place.id));
}
