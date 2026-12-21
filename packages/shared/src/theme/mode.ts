export const UI_THEME_CHOICES = ["auto", "lcd-sage", "lcd-backlit", "pixel-paper"] as const;

/** What the user picks. "auto" follows the device's light or dark setting. */
export type UiTheme = (typeof UI_THEME_CHOICES)[number];

/** A palette that can actually be drawn. */
export type PaletteName = Exclude<UiTheme, "auto">;

export type ColorScheme = "light" | "dark";

export const DEFAULT_UI_THEME: UiTheme = "auto";

export const UI_THEME_LABELS: Record<UiTheme, string> = {
  auto: "Auto",
  "lcd-sage": "LCD Sage",
  "lcd-backlit": "LCD Backlit",
  "pixel-paper": "Pixel Paper",
};

export function parseUiTheme(value: unknown): UiTheme {
  return UI_THEME_CHOICES.includes(value as UiTheme) ? (value as UiTheme) : DEFAULT_UI_THEME;
}

export function resolvePalette(choice: UiTheme, scheme: ColorScheme): PaletteName {
  if (choice !== "auto") return choice;
  return scheme === "dark" ? "lcd-backlit" : "lcd-sage";
}

/** Whether a palette is drawn light-on-dark. Drives native chrome and the logo inversion on web. */
export function schemeOfPalette(palette: PaletteName): ColorScheme {
  return palette === "lcd-backlit" ? "dark" : "light";
}
