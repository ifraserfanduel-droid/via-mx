import * as SecureStore from "expo-secure-store";

import { DEFAULT_UI_THEME, parseUiTheme, type UiTheme } from "@via-mx/shared/theme/mode";

import { buildSecureStoreKey, logSecureStoreError } from "@/lib/ai/secure-store-key";

const STORAGE_KEY = buildSecureStoreKey("viamx", "ui-theme");

export async function getStoredUiTheme(): Promise<UiTheme> {
  try {
    return parseUiTheme(await SecureStore.getItemAsync(STORAGE_KEY));
  } catch (error) {
    logSecureStoreError("getItem", STORAGE_KEY, error);
    return DEFAULT_UI_THEME;
  }
}

export async function storeUiTheme(theme: UiTheme): Promise<void> {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, theme);
  } catch (error) {
    logSecureStoreError("setItem", STORAGE_KEY, error);
  }
}
