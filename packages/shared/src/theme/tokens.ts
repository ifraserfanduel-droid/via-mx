import { resolvePalette, type ColorScheme, type PaletteName, type UiTheme } from "./mode";

export type { ColorScheme } from "./mode";

/** Brand pink for Ask AI and the logo. Identical in every palette on purpose. */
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
  /** Brand pink. Ask AI and the arrow back to you only: other controls use accent so they follow the theme. */
  brand: string;
  /** Links, primary buttons and selected chips. The colour that sets each theme apart. */
  accent: string;
  /** Text and icons on an accent fill. Never use plain white there. */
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
  bg: "#C3CDB7",
  surface: "#D7DFCD",
  text: "#161D12",
  muted: "#333E2C",
  hairline: "#263021",
  map: "#B3BEA6",
  lilac: "#1A4A2D",
  rose: "#8A1F14",
  brand: BRAND_PINK,
  accent: "#1A4A2D",
  accentInk: "#F4F8EC",
  dot: "#95A288",
};

const lcdBacklit: ThemeTokens = {
  bg: "#10160E",
  surface: "#1B2417",
  text: "#E3EFD0",
  muted: "#B7C9A0",
  hairline: "#8FA878",
  map: "#182014",
  lilac: "#F0C24B",
  rose: "#FF9A8C",
  brand: BRAND_PINK,
  accent: "#F0C24B",
  accentInk: "#1A1606",
  dot: "#3E5236",
};

const pixelPaper: ThemeTokens = {
  bg: "#F1EDDF",
  surface: "#FFFDF5",
  text: "#1E241B",
  muted: "#474F40",
  hairline: "#262D22",
  map: "#E8E3D0",
  lilac: "#A8320F",
  rose: "#A32019",
  brand: BRAND_PINK,
  accent: "#A8320F",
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
