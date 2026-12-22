import * as AppleAuthentication from "expo-apple-authentication";
import { Platform } from "react-native";

import { appleSignInNonce } from "@/lib/auth/nonce";
import { getSupabase } from "@/lib/supabase";

export function isAppleSignInAvailable(): boolean {
  return Platform.OS === "ios";
}

/**
 * Apple sends the name only on the first authorization. Replace the default
 * display name (the email's local part) and leave a chosen name alone.
 */
async function saveAppleName(fullName: AppleAuthentication.AppleAuthenticationFullName | null): Promise<void> {
  const name = [fullName?.givenName, fullName?.familyName].filter(Boolean).join(" ").trim();
  if (!name) return;
  const supabase = getSupabase();
  const { data } = await supabase.auth.getUser();
  const defaultName = data.user?.email?.split("@")[0];
  if (!data.user || !defaultName) return;
  await supabase.auth.updateUser({ data: { full_name: name } });
  await supabase.from("profiles").update({ display_name: name }).eq("id", data.user.id).eq("display_name", defaultName);
}

export async function signInWithAppleNative(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isAppleSignInAvailable()) {
    return { ok: false, error: "Sign in with Apple is only available on iOS." };
  }
  try {
    const available = await AppleAuthentication.isAvailableAsync();
    if (!available) {
      return { ok: false, error: "Sign in with Apple is not available on this device." };
    }
    const { raw, hashed } = await appleSignInNonce();
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: hashed,
    });
    if (!credential.identityToken) {
      return { ok: false, error: "Apple did not return an identity token." };
    }
    const supabase = getSupabase();
    const { error } = await supabase.auth.signInWithIdToken({
      provider: "apple",
      token: credential.identityToken,
      nonce: raw,
    });
    if (error) return { ok: false, error: error.message };
    await saveAppleName(credential.fullName);
    return { ok: true };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      const code = String((error as { code: string }).code);
      if (code === "ERR_REQUEST_CANCELED") {
        return { ok: false, error: "Sign in was cancelled." };
      }
    }
    const message = error instanceof Error ? error.message : "Apple sign-in failed.";
    return { ok: false, error: message };
  }
}