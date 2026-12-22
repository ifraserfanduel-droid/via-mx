import { GoogleSignin } from "@react-native-google-signin/google-signin";
import type { User } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";

import { getSupabase } from "@/lib/supabase";
import { deleteAccountRequest } from "@/lib/web-api";

function usesProvider(user: User, provider: string): boolean {
  return Boolean(user.identities?.some((identity) => identity.provider === provider));
}

/** Apple requires token revocation, which needs a fresh authorization code. */
async function appleAuthorizationCode(user: User): Promise<string | null> {
  if (Platform.OS !== "ios" || !usesProvider(user, "apple")) return null;
  const credential = await AppleAuthentication.signInAsync();
  if (!credential.authorizationCode) throw new Error("Apple did not confirm your account.");
  return credential.authorizationCode;
}

export async function deleteAccount(user: User): Promise<{ ok: true } | { ok: false; error: string | null }> {
  try {
    await deleteAccountRequest(await appleAuthorizationCode(user));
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
