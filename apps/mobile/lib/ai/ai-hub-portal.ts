import type { ClientMap, PreferredAi } from "@via-mx/shared/domain/types";

import type * as WebBrowser from "expo-web-browser";

import { createLiveHandlers } from "@/lib/ai/live-handlers";

export type AiHubTab = "claude" | "chatgpt" | "grok" | "gemini" | "via";

export type AiHubOpenRequest = {
  mapId: string;
  map: ClientMap;
  /** True when the map belongs to someone else, so the assistant cannot open it. */
  visiting?: boolean;
  initialTab: AiHubTab;
  initialProvider: PreferredAi;
  initialUrl: string;
  pendingLaunch?: { provider: PreferredAi; prompt: string; summary: string };
  /** Opens straight into the step-by-step guide for connecting this assistant. */
  connect?: PreferredAi;
  onPreferredAi?: (provider: PreferredAi) => void;
};

type HubOpener = (request: AiHubOpenRequest) => Promise<WebBrowser.WebBrowserResult>;

const hubOpeners = createLiveHandlers<HubOpener>();

export const setAndroidAiHubOpener = hubOpeners.register;
export const getAndroidAiHubOpener = hubOpeners.current;

let hubDismiss: (() => void) | null = null;

export function setAndroidAiHubDismiss(handler: (() => void) | null): void {
  hubDismiss = handler;
}

export function dismissAndroidAiHubSheet(): void {
  hubDismiss?.();
}