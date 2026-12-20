import * as SecureStore from "expo-secure-store";

import { isPersistableConversationUrl, providerFromUrl } from "@via-mx/shared/ai/conversation-url";
import type { PreferredAi } from "@via-mx/shared/domain/types";

function storageKey(mapId: string, provider: PreferredAi): string {
  return `viamx:ai-conversation:${mapId}:${provider}`;
}

export async function getStoredConversationUrl(mapId: string, provider: PreferredAi): Promise<string | null> {
  try {
    const raw = await SecureStore.getItemAsync(storageKey(mapId, provider));
    if (!raw) return null;
    if (!isPersistableConversationUrl(raw) || providerFromUrl(raw) !== provider) return null;
    return raw;
  } catch {
    return null;
  }
}

export async function setStoredConversationUrl(
  mapId: string,
  provider: PreferredAi,
  url: string,
): Promise<void> {
  if (!isPersistableConversationUrl(url) || providerFromUrl(url) !== provider) return;
  try {
    await SecureStore.setItemAsync(storageKey(mapId, provider), url.slice(0, 500));
  } catch {
    // ignore secure store failures
  }
}