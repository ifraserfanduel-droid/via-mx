import type { PreferredAi } from "@via-mx/shared/ai/launch";
import { providerFromUrl, providerHomeUrl } from "@via-mx/shared/ai/conversation-url";

import { getStoredConversationUrl, setStoredConversationUrl } from "@/lib/ai/conversation-store";
import { fetchAiEvents, patchMapAiThread } from "@/lib/web-api";

export async function resolveConversationUrl(mapId: string, provider: PreferredAi): Promise<string> {
  const local = await getStoredConversationUrl(mapId, provider);
  if (local) return local;

  if (provider === "claude") {
    try {
      const body = await fetchAiEvents(mapId);
      const thread = body.ai_thread_url?.trim();
      if (thread && providerFromUrl(thread) === "claude") {
        await setStoredConversationUrl(mapId, "claude", thread);
        return thread;
      }
    } catch {
      // fall through
    }
  }

  return providerHomeUrl(provider);
}

export async function rememberConversationUrl(mapId: string, url: string): Promise<void> {
  const provider = providerFromUrl(url);
  if (!provider) return;
  await setStoredConversationUrl(mapId, provider, url);
  if (provider === "claude") {
    void patchMapAiThread(mapId, url).catch(() => undefined);
  }
}