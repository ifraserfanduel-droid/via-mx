import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { getAndroidAiInAppBrowserOpener } from "@/lib/ai/android-ai-browser-portal";
import { isOutsideLink, openOutside } from "@/lib/ai/outside-links";

/** Brand AI entry points — always open in browser (not ChatGPT app) for MCP connect. */
export const CHATGPT_PLUGINS_URL = "https://chatgpt.com/#settings/Connectors";

export const PLATFORM_CONNECT_URL = {
  chatgpt: CHATGPT_PLUGINS_URL,
  claude: "https://claude.ai/settings/connectors",
  grok: "https://grok.com",
  gemini: "https://gemini.google.com/app",
} as const;

export type AiBrowserPlatform = keyof typeof PLATFORM_CONNECT_URL;

/**
 * Open a provider URL in an in-app browser sheet when supported.
 * Android: embedded WebView bottom sheet (~75% default, draggable) inside Via-MX.
 * iOS: expo-web-browser page sheet.
 * Anything else, such as directions, opens in the phone's browser or its own app.
 */
export async function openAiInAppBrowser(url: string): Promise<WebBrowser.WebBrowserResult> {
  if (isOutsideLink(url)) {
    openOutside(url);
    return { type: WebBrowser.WebBrowserResultType.OPENED };
  }
  if (Platform.OS === "android") {
    const embedded = getAndroidAiInAppBrowserOpener();
    if (embedded) {
      return embedded(url);
    }
  }

  const options: WebBrowser.WebBrowserOpenOptions = {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    controlsColor: "#E54877",
    showTitle: true,
    enableBarCollapsing: true,
    ...(Platform.OS === "android"
      ? {
          toolbarColor: "#0F172A",
          secondaryToolbarColor: "#E54877",
          createTask: false,
        }
      : {}),
  };

  try {
    return await WebBrowser.openBrowserAsync(url, options);
  } catch {
    return WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN });
  }
}