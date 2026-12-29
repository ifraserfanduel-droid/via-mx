/** Which photo a horizontal scroll position is showing, clamped to the photos there are. */
export function photoPageAt(offset: number, pageWidth: number, count: number): number {
  if (count < 1 || pageWidth <= 0) return 0;
  return Math.min(count - 1, Math.max(0, Math.round(offset / pageWidth)));
}
