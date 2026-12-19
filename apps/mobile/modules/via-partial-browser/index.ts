import { Platform } from "react-native";
import { requireNativeModule } from "expo-modules-core";

type NativeModule = {
  openPartialBrowser: (url: string, options?: { heightRatio?: number }) => Promise<{ type: string }>;
  isPartialBrowserSupported: () => boolean;
};

const Native: NativeModule | null =
  Platform.OS === "android" ? (requireNativeModule("ViaPartialBrowser") as NativeModule) : null;

export function isPartialBrowserSupported(): boolean {
  if (Platform.OS !== "android" || !Native) return false;
  try {
    return Native.isPartialBrowserSupported();
  } catch {
    return false;
  }
}

export async function openPartialBrowser(
  url: string,
  options?: { heightRatio?: number },
): Promise<{ type: string }> {
  if (!Native) throw new Error("Partial browser is only available on Android.");
  return Native.openPartialBrowser(url, options ?? {});
}