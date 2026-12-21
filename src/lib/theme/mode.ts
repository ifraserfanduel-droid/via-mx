import { parseUiTheme, resolvePalette, schemeOfPalette, UI_THEME_CHOICES, type ColorScheme, type UiTheme } from "@via-mx/shared/theme/mode";

export const UI_THEME_STORAGE_KEY = "via-mx:ui-theme";

const CHOICES_JSON = JSON.stringify(UI_THEME_CHOICES);

/**
 * Runs before first paint. Reads the saved choice from localStorage (default "auto"), then sets
 * data-ui-theme (the choice), data-palette (what is drawn) and data-scheme (light or dark).
 * While the choice is "auto" it follows the OS light/dark setting live.
 */
export const UI_THEME_BOOT_SCRIPT = `(function(){try{var K="${UI_THEME_STORAGE_KEY}",C=${CHOICES_JSON},d=document.documentElement,q=window.matchMedia("(prefers-color-scheme: dark)");function read(){var s=null;try{s=localStorage.getItem(K)}catch(e){}return C.indexOf(s)<0?"auto":s}function apply(){var c=read(),p=c==="auto"?(q.matches?"lcd-backlit":"lcd-sage"):c;d.setAttribute("data-ui-theme",c);d.setAttribute("data-palette",p);d.setAttribute("data-scheme",p==="lcd-backlit"?"dark":"light")}apply();q.addEventListener("change",function(){if(d.getAttribute("data-ui-theme")==="auto")apply()})}catch(e){}})();`;

export function readStoredUiTheme(): UiTheme {
  if (typeof localStorage === "undefined") return "auto";
  try {
    return parseUiTheme(localStorage.getItem(UI_THEME_STORAGE_KEY));
  } catch {
    return "auto";
  }
}

function currentScheme(): ColorScheme {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyUiTheme(choice: UiTheme): void {
  if (typeof document === "undefined") return;
  const palette = resolvePalette(choice, currentScheme());
  const root = document.documentElement;
  root.setAttribute("data-ui-theme", choice);
  root.setAttribute("data-palette", palette);
  root.setAttribute("data-scheme", schemeOfPalette(palette));
  try {
    localStorage.setItem(UI_THEME_STORAGE_KEY, choice);
  } catch {
    // Private mode can block storage. The attributes still switch the page.
  }
}
