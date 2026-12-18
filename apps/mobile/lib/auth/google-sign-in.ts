import { GoogleSignin, statusCodes } from "@react-native-google-signin/google-signin";

import { googleIosClientId, googleWebClientId } from "@/lib/env";
import { getSupabase } from "@/lib/supabase";

let configured = false;

function ensureGoogleConfigured() {
  if (configured) return;
  const webClientId = googleWebClientId();
  if (!webClientId) {
    throw new Error("Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID for native Google sign-in.");
  }
  GoogleSignin.configure({
    webClientId,
    iosClientId: googleIosClientId() ?? undefined,
    offlineAccess: false,
  });
  configured = true;
}

export async function signInWithGoogleNative(): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    ensureGoogleConfigured();
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const result = await GoogleSignin.signIn();
    const idToken = result.data?.idToken;
    if (!idToken) {
      return { ok: false, error: "Google did not return an ID token." };
    }
    const supabase = getSupabase();
    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: idToken });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (error) {
    if (error && typeof error === "object" && "code" in error) {
      const code = (error as { code: string }).code;
      if (code === statusCodes.SIGN_IN_CANCELLED) {
        return { ok: false, error: "Sign in was cancelled." };
      }
      if (code === statusCodes.IN_PROGRESS) {
        return { ok: false, error: "Sign in is already in progress." };
      }
    }
    const message = error instanceof Error ? error.message : "Google sign-in failed.";
    return { ok: false, error: message };
  }
}