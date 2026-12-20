import type { ClientMap, PreferredAi } from "@via-mx/shared/domain/types";

import type * as WebBrowser from "expo-web-browser";

export type AiHubTab = "claude" | "chatgpt" | "grok" | "gemini" | "via";

export type AiHubOpenRequest = {
  mapId: string;
  map: ClientMap;
  initialTab: AiHubTab;
  initialProvider: PreferredAi;
  initialUrl: string;
  pendingLaunch?: { provider: PreferredAi; prompt: string; summary: string };
  onPreferredAi?: (provider: PreferredAi) => void;
};

type HubOpener = (request: AiHubOpenRequest) => Promise<WebBrowser.WebBrowserResult>;

let hubOpener: HubOpener | null = null;

export function setAndroidAiHubOpener(next: HubOpener | null): void {
  hubOpener = next;
}

export function getAndroidAiHubOpener(): HubOpener | null {
  return hubOpener;
}

let hubDismiss: (() => void) | null = null;

export function setAndroidAiHubDismiss(handler: (() => void) | null): void {
  hubDismiss = handler;
}

export function dismissAndroidAiHubSheet(): void {
  hubDismiss?.();
}