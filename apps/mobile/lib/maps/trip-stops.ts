/** Stop number for each place on the itinerary, counted across all days. */
export function tripStopNumbers(
  days: readonly { id: string; dayNumber: number }[],
  stops: readonly { dayId: string; placeId: string; sortOrder: number }[],
): Map<string, number> {
  const dayNumbers = new Map(days.map((day) => [day.id, day.dayNumber]));
  const ordered = stops
    .filter((stop) => dayNumbers.has(stop.dayId))
    .sort((a, b) => dayNumbers.get(a.dayId)! - dayNumbers.get(b.dayId)! || a.sortOrder - b.sortOrder);
  const numbers = new Map<string, number>();
  for (const stop of ordered) {
    if (!numbers.has(stop.placeId)) numbers.set(stop.placeId, numbers.size + 1);
  }
  return numbers;
}
