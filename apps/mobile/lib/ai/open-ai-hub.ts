import * as WebBrowser from "expo-web-browser";
import type { ClientMap, PreferredAi } from "@via-mx/shared/domain/types";
import { Alert } from "react-native";

import { confirmAiSharing } from "@/lib/ai/ai-consent";
import { getAndroidAiHubOpener } from "@/lib/ai/ai-hub-portal";
import { prefilledChatUrl } from "@via-mx/shared/ai/launch";
import { forVisitedMap, visitedMapForPrompts } from "@via-mx/shared/ai/visited-map";
import { providerHomeUrl } from "@via-mx/shared/ai/conversation-url";

import { postAiPromptLaunch } from "@/lib/web-api";

/** Open the in-app AI hub on Via-MX (searches); Claude last chat is restored when that tab is selected. */
export async function openAiHubForMap(
  map: ClientMap,
  options?: {
    onPreferredAi?: (provider: PreferredAi) => void;
    visiting?: boolean;
    connect?: PreferredAi;
    pendingLaunch?: { provider: PreferredAi; prompt: string; summary: string };
  },
): Promise<WebBrowser.WebBrowserResult> {
  const asked = options?.pendingLaunch;
  const pending = asked && options?.visiting ? { ...asked, prompt: forVisitedMap(asked.prompt, map) } : asked;

  // The panel is the only way in: there is deliberately no full-screen browser to fall back to.
  const hub = getAndroidAiHubOpener();
  if (!hub) {
    Alert.alert("Ask AI is not ready", "Close Via-MX fully, open it again and retry.");
    return { type: WebBrowser.WebBrowserResultType.CANCEL };
  }
  if (pending && !(await confirmAiSharing(pending.provider))) {
    return { type: WebBrowser.WebBrowserResultType.CANCEL };
  }
  return hub({
    mapId: map.id,
    map: options?.visiting ? visitedMapForPrompts(map) : map,
    visiting: options?.visiting,
    initialTab: pending?.provider ?? options?.connect ?? "via",
    initialProvider: pending?.provider ?? options?.connect ?? "claude",
    initialUrl: pending ? prefilledChatUrl(pending.provider, pending.prompt) : providerHomeUrl("claude"),
    pendingLaunch: pending,
    connect: options?.connect,
    onPreferredAi: options?.onPreferredAi,
  });
}

export async function launchPromptInAiHub(input: {
  mapId: string;
  provider: PreferredAi;
  prompt: string;
  summary: string;
  setWebUrl: (url: string) => void;
  setTab: (tab: PreferredAi) => void;
  /** Puts the prompt in the saved thread. Returns false when a new chat is needed. */
  continueThread: () => boolean;
}): Promise<void> {
  if (!(await confirmAiSharing(input.provider))) return;
  input.setTab(input.provider);
  if (!input.continueThread()) input.setWebUrl(prefilledChatUrl(input.provider, input.prompt));
  if (!input.summary) return;
  void postAiPromptLaunch(input.mapId, {
    provider: input.provider,
    prompt_text: input.prompt,
    summary: input.summary,
  }).catch(() => undefined);
}