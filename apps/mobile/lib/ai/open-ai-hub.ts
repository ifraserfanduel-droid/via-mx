import * as WebBrowser from "expo-web-browser";
import type { ClientMap, PreferredAi } from "@via-mx/shared/domain/types";
import { Platform } from "react-native";

import { confirmAiSharing } from "@/lib/ai/ai-consent";
import { getAndroidAiHubOpener } from "@/lib/ai/ai-hub-portal";
import { prefilledChatUrl } from "@via-mx/shared/ai/launch";
import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { providerHomeUrl } from "@via-mx/shared/ai/conversation-url";

import { resolveConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { postAiPromptLaunch } from "@/lib/web-api";

/** Open the in-app AI hub on Via-MX (searches); Claude last chat is restored when that tab is selected. */
export async function openAiHubForMap(
  map: ClientMap,
  options?: {
    onPreferredAi?: (provider: PreferredAi) => void;
    pendingLaunch?: { provider: PreferredAi; prompt: string; summary: string };
  },
): Promise<WebBrowser.WebBrowserResult> {
  const pending = options?.pendingLaunch;

  const hub = getAndroidAiHubOpener();
  if (hub) {
    if (Platform.OS === "ios" && pending && !(await confirmAiSharing(pending.provider))) {
      return { type: WebBrowser.WebBrowserResultType.CANCEL };
    }
    return hub({
      mapId: map.id,
      map,
      initialTab: pending ? pending.provider : "via",
      initialProvider: pending?.provider ?? "claude",
      initialUrl: pending
        ? prefilledChatUrl(pending.provider, pending.prompt)
        : providerHomeUrl("claude"),
      pendingLaunch: pending,
      onPreferredAi: options?.onPreferredAi,
    });
  }

  if (pending) {
    if (!(await confirmAiSharing(pending.provider))) return { type: WebBrowser.WebBrowserResultType.CANCEL };
    void postAiPromptLaunch(map.id, {
      provider: pending.provider,
      prompt_text: pending.prompt,
      summary: pending.summary,
    }).catch(() => undefined);
    return openAiInAppBrowser(prefilledChatUrl(pending.provider, pending.prompt));
  }

  const claudeResumeUrl = await resolveConversationUrl(map.id, "claude");
  return openAiInAppBrowser(claudeResumeUrl);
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
  if (Platform.OS === "ios" && !(await confirmAiSharing(input.provider))) return;
  input.setTab(input.provider);
  if (!input.continueThread()) input.setWebUrl(prefilledChatUrl(input.provider, input.prompt));
  if (!input.summary) return;
  void postAiPromptLaunch(input.mapId, {
    provider: input.provider,
    prompt_text: input.prompt,
    summary: input.summary,
  }).catch(() => undefined);
}