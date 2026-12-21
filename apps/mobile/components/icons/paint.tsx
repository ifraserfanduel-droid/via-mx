import { DEFAULT_ICON_MODE, type IconMode } from "@via-mx/shared/icons/mode";
import { createContext, useContext, type ReactNode } from "react";
import { Circle, Path } from "react-native-svg";

import { useTheme } from "@/providers/ThemeProvider";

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

/** Same alpha steps the web mono stylesheet uses, so glyphs keep their shapes. */
const MONO_ALPHA: Record<Paint, number> = {
  outline: 1,
  blue: 0.5,
  ochre: 0.5,
  terracotta: 0.62,
  green: 0.55,
  cream: 0.14,
  bake: 0.55,
  deep: 1,
  stone: 0.32,
  red: 0.62,
  navy: 0.85,
  ink: 1,
  gold: 0.4,
};

const IconModeContext = createContext<IconMode>(DEFAULT_ICON_MODE);
const PaintOverrideContext = createContext<Partial<Record<Paint, string>>>({});

export function IconModeProvider({ mode, children }: { mode: IconMode; children: ReactNode }) {
  return <IconModeContext.Provider value={mode}>{children}</IconModeContext.Provider>;
}

export function useIconMode(): IconMode {
  return useContext(IconModeContext);
}

export function IconPaintOverrides({ overrides, children }: { overrides: Partial<Record<Paint, string>>; children: ReactNode }) {
  return <PaintOverrideContext.Provider value={overrides}>{children}</PaintOverrideContext.Provider>;
}

/** Ink and background for monochrome icons and pins, taken from the theme so they change with it. */
export function useMonoFamily(): { ink: string; wash: string } {
  const theme = useTheme();
  return { ink: theme.text, wash: theme.surface };
}

function monoPaint(token: Paint, ink: string): string {
  const alpha = Math.round(MONO_ALPHA[token] * 255);
  return `${ink}${alpha.toString(16).padStart(2, "0")}`;
}

function paintColor(token: Paint, mode: IconMode, overrides: Partial<Record<Paint, string>>, ink: string): string {
  if (overrides[token]) return overrides[token] as string;
  return mode === "mono" ? monoPaint(token, ink) : PAINT_COLORS[token];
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
  const mode = useIconMode();
  const overrides = useContext(PaintOverrideContext);
  const { ink } = useMonoFamily();
  const fillColor = fill ? paintColor(fill, mode, overrides, ink) : "none";
  const strokeColor = stroke ? paintColor(stroke, mode, overrides, ink) : "none";
  return (
    <Path
      d={d}
      fill={fillColor}
      stroke={strokeColor}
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
  const mode = useIconMode();
  const overrides = useContext(PaintOverrideContext);
  const { ink } = useMonoFamily();
  const fillColor = fill ? paintColor(fill, mode, overrides, ink) : "none";
  const strokeColor = stroke ? paintColor(stroke, mode, overrides, ink) : "none";
  return (
    <Circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fillColor}
      stroke={strokeColor}
      strokeWidth={stroke ? sw : undefined}
    />
  );
}
