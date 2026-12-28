import { Linking } from "react-native";

import { opensInApp } from "@/lib/ai/in-app-address";
import { webAppOrigin } from "@/lib/env-web";

const REPEAT_MS = 3000;

const ownOrigins = [webAppOrigin(), process.env.EXPO_PUBLIC_SUPABASE_URL]
  .filter((address): address is string => Boolean(address))
  .map((address) => new URL(address).origin);

export const isOutsideLink = (url: string) => !opensInApp(url, ownOrigins);

let last = { url: "", at: 0 };

/**
 * Opens a link in the phone's browser. Android can report one tap twice, once before the page loads and once after,
 * so a repeat is ignored and returns false.
 */
export function openOutside(url: string): boolean {
  if (last.url === url && Date.now() - last.at < REPEAT_MS) return false;
  last = { url, at: Date.now() };
  void Linking.openURL(url).catch(() => undefined);
  return true;
}
