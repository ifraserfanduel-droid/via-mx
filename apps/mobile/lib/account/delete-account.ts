import { GoogleSignin } from "@react-native-google-signin/google-signin";
import type { User } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";

import { openAppleWebSession } from "@/lib/auth/apple-web-session";
import { getSupabase } from "@/lib/supabase";
import { deleteAccountRequest, type AppleConfirmation } from "@/lib/web-api";

function usesProvider(user: User, provider: string): boolean {
  return Boolean(user.identities?.some((identity) => identity.provider === provider));
}

/** Apple requires token revocation, so an Apple user confirms with Apple again. Null when they back out. */
async function appleConfirmation(user: User): Promise<AppleConfirmation | null> {
  if (!usesProvider(user, "apple")) return {};
  if (Platform.OS === "ios") {
    const credential = await AppleAuthentication.signInAsync();
    if (!credential.authorizationCode) throw new Error("Apple did not confirm your account.");
    return { appleAuthorizationCode: credential.authorizationCode };
  }
  const session = await openAppleWebSession();
  if (!session) return null;
  if (session.user.id !== user.id) throw new Error("Confirm with the same Apple ID you use for this account.");
  if (!session.provider_refresh_token) throw new Error("Apple did not confirm your account.");
  return { appleRefreshToken: session.provider_refresh_token };
}

export async function deleteAccount(user: User): Promise<{ ok: true } | { ok: false; error: string | null }> {
  try {
    const confirmation = await appleConfirmation(user);
    if (!confirmation) return { ok: false, error: null };
    await deleteAccountRequest(confirmation);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "ERR_REQUEST_CANCELED") {
      return { ok: false, error: null };
    }
    return { ok: false, error: error instanceof Error ? error.message : "Could not delete your account." };
  }
  if (usesProvider(user, "google")) await GoogleSignin.revokeAccess().catch(() => undefined);
  await getSupabase().auth.signOut({ scope: "local" });
  return { ok: true };
}
