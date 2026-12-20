import * as SecureStore from "expo-secure-store";

import { isPersistableConversationUrl, providerFromUrl } from "@via-mx/shared/ai/conversation-url";
import type { PreferredAi } from "@via-mx/shared/domain/types";

import { conversationStorageKey as conversationKey, logSecureStoreError } from "./secure-store-key";

function conversationStorageKey(mapId: string, provider: PreferredAi): string {
  return conversationKey(mapId, provider);
}

export async function getStoredConversationUrl(mapId: string, provider: PreferredAi): Promise<string | null> {
  const key = conversationStorageKey(mapId, provider);
  try {
    const raw = await SecureStore.getItemAsync(key);
    if (!raw) return null;
    if (!isPersistableConversationUrl(raw) || providerFromUrl(raw) !== provider) return null;
    return raw;
  } catch (error) {
    logSecureStoreError("getItem", key, error);
    return null;
  }
}

export async function setStoredConversationUrl(
  mapId: string,
  provider: PreferredAi,
  url: string,
): Promise<void> {
  if (!isPersistableConversationUrl(url) || providerFromUrl(url) !== provider) return;
  const key = conversationStorageKey(mapId, provider);
  try {
    await SecureStore.setItemAsync(key, url.slice(0, 500));
  } catch (error) {
    logSecureStoreError("setItem", key, error);
  }
}