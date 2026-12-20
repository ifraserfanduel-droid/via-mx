import * as SecureStore from "expo-secure-store";

import { isPreferredAi, type PreferredAi } from "@via-mx/shared/ai/launch";

const STORAGE_KEY = "viamx:ai-hub:last-provider";

export async function getLastUsedAiProvider(): Promise<PreferredAi> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (raw && isPreferredAi(raw)) return raw;
  } catch {
    // ignore
  }
  return "claude";
}

export async function setLastUsedAiProvider(provider: PreferredAi): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, provider);
  } catch {
    // ignore
  }
}