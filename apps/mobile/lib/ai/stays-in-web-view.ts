export const ANY_ORIGIN = ["*"];

/** False for addresses such as claude:// or intent:// that would leave Via-MX for another app. */
export function staysInWebView(url: string): boolean {
  return /^(https?|about|blob|data):/i.test(url);
}
