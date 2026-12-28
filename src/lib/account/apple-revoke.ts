import { createPrivateKey, sign } from "node:crypto";

import { DomainError } from "../domain/errors";

const APPLE_ORIGIN = "https://appleid.apple.com";

export interface AppleKeyConfig {
  teamId: string;
  keyId: string;
  privateKey: string;
  clientId: string;
}

export function appleKeyConfig(env: Record<string, string | undefined> = process.env): AppleKeyConfig | null {
  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = env.APPLE_KEY_ID?.trim();
  const privateKey = env.APPLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!teamId || !keyId || !privateKey) return null;
  return { teamId, keyId, privateKey, clientId: env.APPLE_BUNDLE_ID?.trim() || "com.inactra.viamx" };
}

export function appleClientSecret(config: AppleKeyConfig, nowSeconds = Math.floor(Date.now() / 1000)): string {
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "ES256", kid: config.keyId });
  const claims = encode({
    iss: config.teamId,
    iat: nowSeconds,
    exp: nowSeconds + 300,
    aud: APPLE_ORIGIN,
    sub: config.clientId,
  });
  const signature = sign("sha256", Buffer.from(`${header}.${claims}`), {
    key: createPrivateKey(config.privateKey),
    dsaEncoding: "ieee-p1363",
  });
  return `${header}.${claims}.${signature.toString("base64url")}`;
}

/** Reads `sub` from an id_token received directly from Apple over TLS. */
function subjectOf(idToken: string): string | null {
  try {
    const claims = JSON.parse(Buffer.from(idToken.split(".")[1] ?? "", "base64url").toString("utf8"));
    return typeof claims.sub === "string" ? claims.sub : null;
  } catch {
    return null;
  }
}

function postForm(fetcher: typeof fetch, path: string, fields: Record<string, string>): Promise<Response> {
  return fetcher(`${APPLE_ORIGIN}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields).toString(),
  });
}

/** Apple's ID for sign-in on the web and Android. Tokens can only be revoked by the ID they were issued to. */
export const APPLE_WEB_CLIENT_ID = "com.inactra.viamx.web";

export async function revokeAppleRefreshToken(
  refreshToken: string,
  config: AppleKeyConfig,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const revoked = await postForm(fetcher, "/auth/revoke", {
    client_id: config.clientId,
    client_secret: appleClientSecret(config),
    token: refreshToken,
    token_type_hint: "refresh_token",
  });
  if (!revoked.ok) throw new DomainError("APPLE", "Apple could not remove access. Please try again.");
}

/**
 * Exchanges a fresh authorization code and revokes the resulting token, so no
 * Apple token has to be stored between sign-in and account deletion.
 */
export async function revokeAppleAccess(
  input: { authorizationCode: string; expectedSubject: string },
  config: AppleKeyConfig,
  fetcher: typeof fetch = fetch,
): Promise<void> {
  const credentials = { client_id: config.clientId, client_secret: appleClientSecret(config) };
  const exchanged = await postForm(fetcher, "/auth/token", {
    ...credentials,
    code: input.authorizationCode,
    grant_type: "authorization_code",
  });
  const tokens = (await exchanged.json().catch(() => ({}))) as { refresh_token?: string; id_token?: string };
  if (!exchanged.ok || !tokens.refresh_token || !tokens.id_token) {
    throw new DomainError("APPLE", "Apple could not confirm your account. Please try again.");
  }
  if (subjectOf(tokens.id_token) !== input.expectedSubject) {
    throw new DomainError("FORBIDDEN", "Confirm with the same Apple ID you use for this account.");
  }
  await revokeAppleRefreshToken(tokens.refresh_token, config, fetcher);
}
