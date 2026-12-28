import * as SecureStore from "expo-secure-store";

import { isOfferedAi, type PreferredAi } from "@via-mx/shared/ai/launch";

import { lastUsedAiProviderStorageKey, logSecureStoreError } from "./secure-store-key";

const STORAGE_KEY = lastUsedAiProviderStorageKey();

export async function getLastUsedAiProvider(): Promise<PreferredAi> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (isOfferedAi(raw)) return raw;
  } catch (error) {
    logSecureStoreError("getItem", STORAGE_KEY, error);
  }
  return "claude";
}

export async function setLastUsedAiProvider(provider: PreferredAi): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, provider);
  } catch (error) {
    logSecureStoreError("setItem", STORAGE_KEY, error);
  }
}