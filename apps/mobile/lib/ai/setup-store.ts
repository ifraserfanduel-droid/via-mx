import { isPreferredAi, type PreferredAi } from "@via-mx/shared/ai/launch";
import * as SecureStore from "expo-secure-store";

import { connectorSetupStorageKey, logSecureStoreError } from "./secure-store-key";

const STORAGE_KEY = connectorSetupStorageKey();

/** Providers the user has already connected to Via-MX on this device. */
export async function getConnectedProviders(): Promise<PreferredAi[]> {
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    return (raw ?? "").split(",").filter(isPreferredAi);
  } catch (error) {
    logSecureStoreError("getItem", STORAGE_KEY, error);
    return [];
  }
}

export async function setConnectedProviders(providers: readonly PreferredAi[]): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, providers.join(","));
  } catch (error) {
    logSecureStoreError("setItem", STORAGE_KEY, error);
  }
}
