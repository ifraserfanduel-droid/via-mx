export type RecoveryLink = { ok: true; accessToken: string; refreshToken: string } | { ok: false };

/** Reads the part of a password reset link after the #, which only the browser sees. */
export function readRecoveryLink(hash: string): RecoveryLink {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (params.get("type") !== "recovery" || !accessToken || !refreshToken) return { ok: false };
  return { ok: true, accessToken, refreshToken };
}
