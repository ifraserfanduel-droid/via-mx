import { resolvePalette, type ColorScheme, type PaletteName, type UiTheme } from "./mode";

export type { ColorScheme } from "./mode";

/** Brand pink for Ask AI and primary CTAs. Identical in every palette on purpose. */
export const BRAND_PINK = "#E54877";

export interface ThemeTokens {
  bg: string;
  /** Raised panels: sheets, cards, inputs. */
  surface: string;
  text: string;
  muted: string;
  /** Borders and rules. In the 8-bit palettes this is the ink colour. */
  hairline: string;
  map: string;
  /** Kickers and dotted filter underlines. */
  lilac: string;
  /** Errors and destructive actions. */
  rose: string;
  /** Brand pink used for Ask AI and primary CTAs. */
  brand: string;
  /** Primary action fill for non-brand buttons. */
  accent: string;
  accentInk: string;
  /** Dot-matrix texture on icon tiles. */
  dot: string;
}

/** Pixel unit and stroke widths shared by every palette. */
export const PIXEL = {
  border: 2,
  shadowOffset: 3,
  /** Corner radius for boxes, buttons and chips. Matches --radius-* on web. */
  corner: 2,
  tileRadius: 6,
} as const;

const lcdSage: ThemeTokens = {
  bg: "#A7B39B",
  surface: "#B7C2AB",
  text: "#263021",
  muted: "#364130",
  hairline: "#263021",
  map: "#9DAA90",
  lilac: "#263021",
  rose: "#7A2118",
  brand: BRAND_PINK,
  accent: "#263021",
  accentInk: "#B7C2AB",
  dot: "#7F8D74",
};

const lcdBacklit: ThemeTokens = {
  bg: "#1C2419",
  surface: "#243020",
  text: "#C3D6A8",
  muted: "#9DB286",
  hairline: "#C3D6A8",
  map: "#212B1D",
  lilac: "#C3D6A8",
  rose: "#FF8A7A",
  brand: BRAND_PINK,
  accent: "#C3D6A8",
  accentInk: "#1C2419",
  dot: "#3E5236",
};

const pixelPaper: ThemeTokens = {
  bg: "#F1EDDF",
  surface: "#FFFDF5",
  text: "#262D22",
  muted: "#4F5946",
  hairline: "#262D22",
  map: "#E8E3D0",
  lilac: "#262D22",
  rose: "#B3261E",
  brand: BRAND_PINK,
  accent: "#D9481F",
  accentInk: "#FFFDF5",
  dot: "#D8D2BE",
};

export const PALETTES: Record<PaletteName, ThemeTokens> = {
  "lcd-sage": lcdSage,
  "lcd-backlit": lcdBacklit,
  "pixel-paper": pixelPaper,
};

export function themeForPalette(palette: PaletteName): ThemeTokens {
  return PALETTES[palette];
}

/** Resolves what the user picked, plus the device's current light or dark setting, to tokens. */
export function themeForChoice(choice: UiTheme, scheme: ColorScheme): ThemeTokens {
  return PALETTES[resolvePalette(choice, scheme)];
}

export const lightTheme: ThemeTokens = lcdSage;
export const darkTheme: ThemeTokens = lcdBacklit;

export function themeForScheme(scheme: ColorScheme): ThemeTokens {
  return scheme === "dark" ? darkTheme : lightTheme;
}
