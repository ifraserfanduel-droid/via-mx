export type IconMode = "coloured" | "mono";

export const DEFAULT_ICON_MODE: IconMode = "mono";

/** One ink for monotone pins and glyphs. Matches the web `--ink` token. */
export const MONO_ICON_INK = "#0C4A6E";
export const MONO_PIN_WASH = "#E0F2FE";

export function parseIconMode(value: unknown): IconMode {
  return value === "coloured" ? "coloured" : DEFAULT_ICON_MODE;
}
