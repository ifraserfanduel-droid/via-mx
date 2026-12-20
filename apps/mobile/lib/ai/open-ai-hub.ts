import * as WebBrowser from "expo-web-browser";
import type { ClientMap, PreferredAi } from "@via-mx/shared/domain/types";
import { Platform } from "react-native";

import { getAndroidAiHubOpener } from "@/lib/ai/ai-hub-portal";
import { prefilledChatUrl } from "@via-mx/shared/ai/launch";
import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { resolveConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { postAiPromptLaunch } from "@/lib/web-api";

/** Open the Android AI hub on Claude's last conversation (device + map thread fallback). */
export async function openAiHubForMap(
  map: ClientMap,
  options?: {
    onPreferredAi?: (provider: PreferredAi) => void;
    pendingLaunch?: { provider: PreferredAi; prompt: string; summary: string };
  },
): Promise<WebBrowser.WebBrowserResult> {
  const initialProvider: PreferredAi = "claude";
  const initialUrl = await resolveConversationUrl(map.id, initialProvider);

  if (Platform.OS === "android") {
    const hub = getAndroidAiHubOpener();
    if (hub) {
      const pending = options?.pendingLaunch;
      return hub({
        mapId: map.id,
        map,
        initialTab: pending ? pending.provider : initialProvider,
        initialProvider: pending?.provider ?? initialProvider,
        initialUrl: pending ? prefilledChatUrl(pending.provider, pending.prompt) : initialUrl,
        pendingLaunch: pending,
        onPreferredAi: options?.onPreferredAi,
      });
    }
  }

  return openAiInAppBrowser(initialUrl);
}

export async function launchPromptInAiHub(input: {
  mapId: string;
  provider: PreferredAi;
  prompt: string;
  summary: string;
  setWebUrl: (url: string) => void;
  setTab: (tab: "claude" | "chatgpt" | "grok") => void;
}): Promise<void> {
  const url = prefilledChatUrl(input.provider, input.prompt);
  input.setTab(input.provider);
  input.setWebUrl(url);
  void postAiPromptLaunch(input.mapId, {
    provider: input.provider,
    prompt_text: input.prompt,
    summary: input.summary,
  }).catch(() => undefined);
}