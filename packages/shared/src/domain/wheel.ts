/** How far one hard flick can carry a row. There is this much on each side, so the end is never reached. */
const FLICK_REACH = 1600;

/** How much of the last item shows before the first, as a hint that the row goes round. */
const PEEK = 28;

/** How many times to repeat a row so it can go round. 1 means everything fits and there is nothing to turn. */
export function wheelCopies(rowWidth: number, viewport: number): number {
  if (rowWidth <= viewport) return 1;
  return 2 * Math.ceil(Math.max(FLICK_REACH, viewport) / rowWidth) + 1;
}

/** Where to start: the first item of the middle copy, just after the end of the one before. */
export function wheelStart(rowWidth: number, copies: number): number {
  return copies > 1 ? ((copies - 1) / 2) * rowWidth - PEEK : 0;
}

/** The same view on the middle copy, so the row can be moved back there without anything appearing to change. */
export function wheelRest(offset: number, rowWidth: number, copies: number): number {
  return offset - Math.round((offset - wheelStart(rowWidth, copies)) / rowWidth) * rowWidth;
}
