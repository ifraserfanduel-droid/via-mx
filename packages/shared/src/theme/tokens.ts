/**
 * Ian theme mix — see project docs/theme-mix.md
 */
export type ColorScheme = "light" | "dark";

export interface ThemeTokens {
  bg: string;
  text: string;
  muted: string;
  hairline: string;
  map: string;
  lilac: string;
  /** Semantic accent (filters, links). */
  rose: string;
  /** Brand pink used for Ask AI and primary CTAs — #E54877 on web. */
  brand: string;
}

export const lightTheme: ThemeTokens = {
  bg: "#F0F7FA",
  text: "#0C4A6E",
  muted: "#64748B",
  hairline: "#BAE6FD",
  map: "#E0F2FE",
  lilac: "#7C3AED",
  rose: "#E11D48",
  brand: "#E54877",
};

export const darkTheme: ThemeTokens = {
  bg: "#0F172A",
  text: "#E2E8F0",
  muted: "#94A3B8",
  hairline: "rgba(148, 163, 184, 0.35)",
  map: "#1E293B",
  lilac: "#A78BFA",
  rose: "#E11D48",
  brand: "#E54877",
};

export function themeForScheme(scheme: ColorScheme): ThemeTokens {
  return scheme === "dark" ? darkTheme : lightTheme;
}