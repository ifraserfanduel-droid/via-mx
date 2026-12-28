import { createClient, type Session } from "@supabase/supabase-js";
import * as WebBrowser from "expo-web-browser";

import { APPLE_WEB_REDIRECT, readAppleCallback } from "@/lib/auth/apple-web-callback";
import { supabaseAnonKey, supabaseUrl } from "@/lib/env";

/**
 * Apple's sign-in page in a browser tab, for Android. Uses its own client, so
 * the app's session only changes when the caller chooses to use the result.
 * Returns null when the user closes the page.
 */
export async function openAppleWebSession(): Promise<Session | null> {
  const client = createClient(supabaseUrl()!, supabaseAnonKey()!, {
    auth: { flowType: "pkce", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.auth.signInWithOAuth({
    provider: "apple",
    options: { redirectTo: APPLE_WEB_REDIRECT, scopes: "name email", skipBrowserRedirect: true },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, APPLE_WEB_REDIRECT);
  if (result.type !== "success") return null;
  const callback = readAppleCallback(result.url);
  if (!callback.ok) throw new Error(callback.error);
  const exchanged = await client.auth.exchangeCodeForSession(callback.code);
  if (exchanged.error) throw exchanged.error;
  return exchanged.data.session;
}
