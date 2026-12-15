import type { SVGProps } from "react";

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

function paintStyle(fill: Paint | undefined, stroke: Paint | undefined, sw: number): SVGProps<SVGPathElement>["style"] {
  return {
    fill: fill ? `var(--ico-${fill})` : "none",
    stroke: stroke ? `var(--ico-${stroke})` : "none",
    fillOpacity: fill ? `var(--ico-a-${fill})` : undefined,
    strokeOpacity: stroke ? `var(--ico-a-${stroke})` : undefined,
    strokeWidth: stroke ? sw : undefined,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };
}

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
  return <path d={d} style={paintStyle(fill, stroke, sw)} />;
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
  return <circle cx={cx} cy={cy} r={r} style={paintStyle(fill, stroke, sw)} />;
}
