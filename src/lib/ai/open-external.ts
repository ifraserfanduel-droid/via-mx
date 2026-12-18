/** Client helpers for opening ChatGPT / Claude / Grok from Via-MX. */

export type ClientOs = "android" | "ios" | "desktop";

/** Verified Android package for ChatGPT (assetlinks.json on chatgpt.com). */
export const CHATGPT_ANDROID_PACKAGE = "com.openai.chatgpt";

/** Prefer Chrome when Connect must stay in a browser (not the ChatGPT app). */
export const CHROME_ANDROID_PACKAGE = "com.android.chrome";

/**
 * Closest verified ChatGPT web entry for adding a custom MCP server.
 * OpenAI documents: Plugins → Add → Add custom MCP server.
 * No verified query/hash opens or prefills that form (open feature requests only).
 */
export const CHATGPT_PLUGINS_URL = "https://chatgpt.com/plugins";

/** Values for ChatGPT's Add custom MCP server form. */
export const CHATGPT_CONNECTOR_NAME = "Via-MX";
export const CHATGPT_CONNECTOR_DESCRIPTION =
  "Maps your own AI can keep — trips, pins, lists, and Taste Profile tools.";

/**
 * Plugins URL that stays in the browser on iOS when possible.
 * ChatGPT's apple-app-site-association excludes `?no_universal_links=1` from Universal Links.
 */
export function chatgptConnectBrowserUrl(): string {
  const url = new URL(CHATGPT_PLUGINS_URL);
  url.searchParams.set("no_universal_links", "1");
  return url.toString();
}

export function detectClientOs(ua?: string, platform?: string, maxTouchPoints?: number): ClientOs {
  const agent = ua ?? (typeof navigator !== "undefined" ? navigator.userAgent : "");
  const plat = platform ?? (typeof navigator !== "undefined" ? navigator.platform : "");
  const touches =
    maxTouchPoints ?? (typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0);
  if (/Android/i.test(agent)) return "android";
  if (/iPad|iPhone|iPod/i.test(agent)) return "ios";
  if (plat === "MacIntel" && touches > 1) return "ios";
  return "desktop";
}

/**
 * Chrome Android Intent URL that prefers a specific package, with https fallback.
 * Spec: https://developer.chrome.com/docs/android/intents
 */
export function androidHttpsIntentUrl(httpsUrl: string, packageName: string): string {
  const url = new URL(httpsUrl);
  if (url.protocol !== "https:") {
    throw new Error("Only https URLs can be wrapped as Android intents.");
  }
  const hostPath = `${url.host}${url.pathname}${url.search}${url.hash}`;
  const fallback = encodeURIComponent(httpsUrl);
  return `intent://${hostPath}#Intent;scheme=https;package=${packageName};S.browser_fallback_url=${fallback};end`;
}

/**
 * Connect must open Plugins in a *browser* (mobile Chrome works; the ChatGPT app cannot add MCP).
 * Android: Intent into Chrome. iOS/desktop: https with no_universal_links=1.
 */
export function hrefForChatgptConnect(os: ClientOs): string {
  const browserUrl = chatgptConnectBrowserUrl();
  if (os === "android") {
    return androidHttpsIntentUrl(browserUrl, CHROME_ANDROID_PACKAGE);
  }
  return browserUrl;
}

/** Href for Ask AI / Test run. Android + ChatGPT uses an Intent into the ChatGPT app. */
export function hrefForAiOpen(httpsUrl: string, opts: { provider: string; os: ClientOs }): string {
  if (opts.provider === "chatgpt" && opts.os === "android") {
    return androidHttpsIntentUrl(httpsUrl, CHATGPT_ANDROID_PACKAGE);
  }
  return httpsUrl;
}

/**
 * Open an AI https URL. On mobile, prefer a same-tab / direct anchor click so
 * iOS Universal Links and Android App Links / Intents can hand off to the app.
 * Desktop keeps a new-tab window.open.
 */
export function openAiHttps(httpsUrl: string, opts: { provider: string }): void {
  if (typeof window === "undefined") return;
  const os = detectClientOs();
  const href = hrefForAiOpen(httpsUrl, { provider: opts.provider, os });

  if (os === "android" || os === "ios") {
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.rel = "noreferrer";
    // Same-tab navigation is more reliable for Universal / App Links than window.open.
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    return;
  }

  window.open(httpsUrl, "_blank", "noopener,noreferrer");
}
