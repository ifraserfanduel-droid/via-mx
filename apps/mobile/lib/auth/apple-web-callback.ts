export const APPLE_WEB_REDIRECT = "viamx://auth/callback";

/** Reads the one-time sign-in code from the link Supabase opens after Apple's sign-in page. */
export function readAppleCallback(url: string): { ok: true; code: string } | { ok: false; error: string } {
  if (!url.startsWith(`${APPLE_WEB_REDIRECT}?`)) return { ok: false, error: "Apple sign-in did not finish." };
  const params = new URLSearchParams(url.slice(APPLE_WEB_REDIRECT.length + 1).split("#")[0]);
  const error = params.get("error_description") ?? params.get("error");
  if (error) return { ok: false, error };
  const code = params.get("code");
  return code ? { ok: true, code } : { ok: false, error: "Apple sign-in did not finish." };
}
