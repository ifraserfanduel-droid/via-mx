import { Circle, Path } from "react-native-svg";

export type Paint =
  | "outline"
  | "blue"
  | "ochre"
  | "terracotta"
  | "green"
  | "cream"
  | "bake"
  | "deep"
  | "stone"
  | "red"
  | "navy"
  | "ink"
  | "gold";

const PAINT_COLORS: Record<Paint, string> = {
  outline: "#1f4e8c",
  blue: "#2e86ab",
  ochre: "#e0a526",
  terracotta: "#c8452d",
  green: "#2e8b57",
  cream: "#fbf8f1",
  bake: "#f4a532",
  deep: "#7a3f12",
  stone: "#9fb0bf",
  red: "#d52b1e",
  navy: "#14246e",
  ink: "#1a1a1a",
  gold: "#fcd116",
};

export function P({
  d,
  fill,
  stroke,
  sw = 1.35,
}: {
  d: string;
  fill?: Paint;
  stroke?: Paint;
  sw?: number;
}) {
  return (
    <Path
      d={d}
      fill={fill ? PAINT_COLORS[fill] : "none"}
      stroke={stroke ? PAINT_COLORS[stroke] : "none"}
      strokeWidth={stroke ? sw : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function C({
  cx,
  cy,
  r,
  fill,
  stroke,
  sw = 1.1,
}: {
  cx: number;
  cy: number;
  r: number;
  fill?: Paint;
  stroke?: Paint;
  sw?: number;
}) {
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fill ? PAINT_COLORS[fill] : "none"}
      stroke={stroke ? PAINT_COLORS[stroke] : "none"}
      strokeWidth={stroke ? sw : undefined}
    />
  );
}