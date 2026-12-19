import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { isPartialBrowserSupported, openPartialBrowser } from "via-partial-browser";

/** Brand AI entry points — always open in browser (not ChatGPT app) for MCP connect. */
export const CHATGPT_PLUGINS_URL = "https://chatgpt.com/#settings/Connectors";

export const PLATFORM_CONNECT_URL = {
  chatgpt: CHATGPT_PLUGINS_URL,
  claude: "https://claude.ai/settings/connectors",
  grok: "https://grok.com",
} as const;

export type AiBrowserPlatform = keyof typeof PLATFORM_CONNECT_URL;

/**
 * Open a provider URL in an in-app browser sheet when supported.
 * On Android tries partial-height Custom Tabs first, then expo-web-browser PAGE_SHEET, then FULL_SCREEN.
 */
export async function openAiInAppBrowser(url: string): Promise<WebBrowser.WebBrowserResult> {
  if (Platform.OS === "android" && isPartialBrowserSupported()) {
    try {
      await openPartialBrowser(url, { heightRatio: 0.65 });
      return { type: WebBrowser.WebBrowserResultType.OPENED };
    } catch {
      // fall through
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
        }
      : {}),
  };

  try {
    return await WebBrowser.openBrowserAsync(url, options);
  } catch {
    return WebBrowser.openBrowserAsync(url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN });
  }
}