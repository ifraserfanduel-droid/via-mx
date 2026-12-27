/**
 * Geometry for the 8-bit icon tile: a flat square with stepped (pixel) corners and a dot-matrix
 * texture. Web and mobile both draw it from these strings so the two stay identical.
 * Everything is integer units inside whatever viewBox the caller uses.
 */

/** Square outline with a one-step stair corner of `cut` units. Clockwise from the top-left. */
export function tileOutlinePath(x: number, y: number, size: number, cut: number): string {
  const right = x + size;
  const bottom = y + size;
  return [
    `M${x + cut} ${y}`,
    `H${right - cut}`,
    `V${y + cut}`,
    `H${right}`,
    `V${bottom - cut}`,
    `H${right - cut}`,
    `V${bottom}`,
    `H${x + cut}`,
    `V${bottom - cut}`,
    `H${x}`,
    `V${y + cut}`,
    `H${x + cut}`,
    "Z",
  ].join("");
}

/**
 * Dot-matrix texture: a regular grid of small squares as one path. `inset` keeps the dots clear
 * of the border so they never touch it.
 */
export function tileDotsPath(x: number, y: number, size: number, step: number, dot: number, inset: number): string {
  const count = Math.floor((size - 2 * inset - dot) / step) + 1;
  const span = (count - 1) * step + dot;
  const start = (size - span) / 2;
  const squares: string[] = [];
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      squares.push(`M${x + start + column * step} ${y + start + row * step}h${dot}v${dot}h-${dot}z`);
    }
  }
  return squares.join("");
}

/** Pin tile geometry in the 56-unit pin box, shared by single and split pins. */
export const PIN_TILE = {
  x: 5,
  y: 5,
  size: 46,
  cut: 4,
  shadow: 3,
  dotStep: 4,
  dot: 1.5,
  dotInset: 4,
} as const;

/** Cluster tile geometry in the 48-unit cluster box. */
export const CLUSTER_TILE = {
  x: 5,
  y: 5,
  size: 36,
  cut: 3,
  shadow: 3,
  dotStep: 4,
  dot: 1.5,
  dotInset: 4,
} as const;

export interface TileGeometry {
  x: number;
  y: number;
  size: number;
  cut: number;
  shadow: number;
  dotStep: number;
  dot: number;
  dotInset: number;
}

/** Icons at least this big get a tile (list rows, cards, pickers); smaller chip glyphs stay bare. */
export const INLINE_TILE_MIN_ICON = 18;

/** Room an inline icon tile adds around its icon: 2px border, 2px gap, each side. */
export const INLINE_TILE_PAD = 4;

/** Tile for a list or card icon, drawn in a square box of `box` units (1 unit = 1px). */
export function inlineTile(box: number): TileGeometry {
  return { x: 1, y: 1, size: box - 4, cut: box >= 30 ? 3 : 2, shadow: 2, dotStep: 3, dot: 1, dotInset: 3 };
}

/** Everything needed to draw one tile. */
export function tileShapes(tile: TileGeometry) {
  return {
    outline: tileOutlinePath(tile.x, tile.y, tile.size, tile.cut),
    shadow: tileOutlinePath(tile.x + tile.shadow, tile.y + tile.shadow, tile.size, tile.cut),
    dots: tileDotsPath(tile.x, tile.y, tile.size, tile.dotStep, tile.dot, tile.dotInset),
  };
}

/** One section of a split pin, in the 56-unit pin box. */
export interface PinSection {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Centre of the section's icon. */
  cx: number;
  cy: number;
  /** Icon size in pin-box units. */
  icon: number;
}

const LEFT = { x: 5, y: 5, width: 23, height: 46, cx: 16.5, cy: 28, icon: 18 };
const RIGHT = { x: 28, y: 5, width: 23, height: 46, cx: 39.5, cy: 28, icon: 18 };
const TOP_LEFT = { x: 5, y: 5, width: 23, height: 23, cx: 16.5, cy: 16.5, icon: 14 };
const TOP_RIGHT = { x: 28, y: 5, width: 23, height: 23, cx: 39.5, cy: 16.5, icon: 14 };
const BOTTOM_LEFT = { x: 5, y: 28, width: 23, height: 23, cx: 16.5, cy: 39.5, icon: 14 };
const BOTTOM_RIGHT = { x: 28, y: 28, width: 23, height: 23, cx: 39.5, cy: 39.5, icon: 14 };

const LEAD = { x: 5, y: 5, width: 28, height: 46, cx: 19, cy: 28, icon: 22 };
const AFTER_LEAD = { x: 33, y: 5, width: 18, height: 46, cx: 42, cy: 28, icon: 15 };

/** The bigger of two slices gets the wider side from this share of the pin. */
const LEAD_SHARE = 5 / 8;

/** Most sections a pin can be cut into. */
export const MAX_PIN_SECTIONS = 4;

/**
 * Straight, pixel-aligned cuts of the pin tile: two halves, a wide and a narrow side, a half plus two quarters, or four
 * quarters. Sections run biggest first, so give them to slices in descending weight.
 */
export function splitLayout(weights: readonly number[]): { sections: PinSection[]; dividers: string } {
  const count = weights.length;
  if (count >= 4) {
    return { sections: [TOP_LEFT, TOP_RIGHT, BOTTOM_LEFT, BOTTOM_RIGHT], dividers: "M28 5V51M5 28H51" };
  }
  if (count === 3) {
    return { sections: [LEFT, TOP_RIGHT, BOTTOM_RIGHT], dividers: "M28 5V51M28 28H51" };
  }
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (Math.max(...weights) / total >= LEAD_SHARE) {
    return { sections: [LEAD, AFTER_LEAD], dividers: "M33 5V51" };
  }
  return { sections: [LEFT, RIGHT], dividers: "M28 5V51" };
}
