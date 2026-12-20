import type { PreferredAi } from "@via-mx/shared/ai/launch";
import { providerFromUrl, providerHomeUrl } from "@via-mx/shared/ai/conversation-url";

import { getStoredConversationUrl, setStoredConversationUrl } from "@/lib/ai/conversation-store";
import { withTimeout } from "@/lib/ai/with-timeout";
import { fetchAiEvents, patchMapAiThread } from "@/lib/web-api";

const AI_EVENTS_TIMEOUT_MS = 4_000;

export async function resolveConversationUrl(mapId: string, provider: PreferredAi): Promise<string> {
  const local = await getStoredConversationUrl(mapId, provider);
  if (local) return local;

  if (provider === "claude") {
    try {
      const body = await withTimeout(fetchAiEvents(mapId), AI_EVENTS_TIMEOUT_MS, {
        events: [],
        ai_thread_url: null,
      });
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