import { DEFAULT_ICON_MODE, parseIconMode, type IconMode } from "@via-mx/shared/icons/mode";

export type { IconMode };
export { DEFAULT_ICON_MODE, MONO_ICON_INK, MONO_PIN_WASH, parseIconMode } from "@via-mx/shared/icons/mode";

export const ICON_MODE_STORAGE_KEY = "via-mx:icon-mode";
export const ICON_MODE_COOKIE = "via-mx-icon-mode";

/** Runs before first paint. localStorage wins; the cookie covers a signed-in return visit. */
export const ICON_MODE_BOOT_SCRIPT = `(function(){try{var s=localStorage.getItem("${ICON_MODE_STORAGE_KEY}");var m=s==="mono"||s==="coloured"?s:null;if(!m){var c=document.cookie.match(/(?:^|; )${ICON_MODE_COOKIE}=(coloured|mono)/);m=c?c[1]:null;}if(m)document.documentElement.setAttribute("data-icon-mode",m);}catch(e){}})();`;

export function readStoredIconMode(): IconMode {
  if (typeof localStorage === "undefined") return DEFAULT_ICON_MODE;
  try {
    return parseIconMode(localStorage.getItem(ICON_MODE_STORAGE_KEY));
  } catch {
    return DEFAULT_ICON_MODE;
  }
}

export function applyIconMode(mode: IconMode): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-icon-mode", mode);
  try {
    localStorage.setItem(ICON_MODE_STORAGE_KEY, mode);
  } catch {
    // Private mode can block storage. The attribute still switches the page.
  }
}
