import Svg, { Path } from "react-native-svg";

/** Menu icons drawn on a 12 by 12 pixel grid, where # is a filled pixel. */
const PIXELS = {
  cities: [
    "............",
    "...####.....",
    "...#.##.....",
    "...####.....",
    "...##.#.####",
    "##.####.#.##",
    "##.#.##.####",
    "##.####.##.#",
    "##.##.#.####",
    "##.####.#.##",
    "##.####.####",
    "############",
  ],
  trips: [
    "............",
    "....####....",
    "....#..#....",
    "############",
    "############",
    "##.######.##",
    "##.######.##",
    "##.######.##",
    "##.######.##",
    "##.######.##",
    "############",
    "############",
  ],
  discover: [
    "....####....",
    "..##....##..",
    ".#........#.",
    ".#.....##.#.",
    "#....####..#",
    "#....###...#",
    "#...###....#",
    "#..####....#",
    ".#.##.....#.",
    ".#........#.",
    "..##....##..",
    "....####....",
  ],
  share: [
    "........##..",
    ".......####.",
    ".......####.",
    ".....##.##..",
    ".####.......",
    "#####.......",
    "#####.......",
    ".####.......",
    ".....##.##..",
    ".......####.",
    ".......####.",
    "........##..",
  ],
  profile: [
    "....####....",
    "...######...",
    "...######...",
    "...######...",
    "...######...",
    "....####....",
    "............",
    "..########..",
    ".##########.",
    "############",
    "############",
    "############",
  ],
} as const;

export type MenuIconName = keyof typeof PIXELS;

/** One path per icon, a rectangle for each run of pixels, so no seams show between them. */
const PATHS = Object.fromEntries(
  Object.entries(PIXELS).map(([name, rows]) => [
    name,
    rows
      .flatMap((row, y) => [...row.matchAll(/#+/g)].map((run) => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`))
      .join(""),
  ]),
) as Record<MenuIconName, string>;

export function MenuIcon({ name, color, size = 12 }: { name: MenuIconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 12 12">
      <Path d={PATHS[name]} fill={color} />
    </Svg>
  );
}
