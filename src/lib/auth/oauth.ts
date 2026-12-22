import "server-only";

import { randomBytes } from "node:crypto";

import { hashApiKey, hashesMatch } from "@/lib/auth/api-key";
import { verifyCodeChallenge } from "@/lib/auth/pkce";
import { appUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const SCOPE_SET = new Set(["maps:read", "maps:write"]);
const ACCESS_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CODE_TTL_MS = 10 * 60 * 1000;

export interface OAuthClient {
  clientId: string;
  clientName: string | null;
  redirectUris: string[];
  secretHash: string | null;
  authMethod: "none" | "client_secret_post";
}

export interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  responseType: string;
  codeChallenge: string;
  codeChallengeMethod: string;
  state: string | null;
  scope: string;
}

export function supportedScope(value: string | null | undefined): string {
  const requested = (value ?? "").split(/\s+/).filter((scope) => SCOPE_SET.has(scope));
  return requested.length > 0 ? requested.join(" ") : "maps:read maps:write";
}

export function isRedirectUriAllowed(uri: string): boolean {
  try {
    const url = new URL(uri);
    if (url.username || url.password) return false;
    if (url.protocol === "https:") return true;
    if (url.protocol !== "http:") return false;
    return url.hostname === "localhost" || url.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

export async function registerOauthClient(input: {
  redirectUris: string[];
  clientName?: string | null;
  authMethod?: string | null;
}): Promise<{ client: OAuthClient; clientSecret: string | null }> {
  const redirectUris = [...new Set(input.redirectUris.map((uri) => uri.trim()))];
  if (redirectUris.length === 0 || redirectUris.length > 10) {
    throw new OAuthError("invalid_client_metadata", "Provide between 1 and 10 redirect URIs.");
  }
  if (redirectUris.some((uri) => uri.length > 500 || !isRedirectUriAllowed(uri))) {
    throw new OAuthError("invalid_redirect_uri", "Redirect URIs must be https, or http on localhost.");
  }
  const authMethod = input.authMethod ?? "none";
  if (authMethod !== "none" && authMethod !== "client_secret_post") {
    throw new OAuthError("invalid_client_metadata", "token_endpoint_auth_method must be none or client_secret_post.");
  }
  const clientName = input.clientName?.trim().slice(0, 120) || null;
  const clientSecret = authMethod === "client_secret_post" ? `vmx_secret_${randomBytes(32).toString("base64url")}` : null;
  const client: OAuthClient = {
    clientId: `vmx_client_${randomBytes(16).toString("base64url")}`,
    clientName,
    redirectUris,
    secretHash: clientSecret ? hashApiKey(clientSecret) : null,
    authMethod,
  };
  const admin = createAdminClient();
  const { error } = await admin.from("oauth_clients").insert({
    client_id: client.clientId,
    client_name: client.clientName,
    redirect_uris: client.redirectUris,
    client_secret_hash: client.secretHash,
    token_endpoint_auth_method: client.authMethod,
  });
  if (error) throw new OAuthError("server_error", "Could not save the OAuth client.");
  return { client, clientSecret };
}

export async function getOauthClient(clientId: string): Promise<OAuthClient | null> {
  if (!clientId || clientId.length > 200) return null;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("oauth_clients")
    .select("client_id, client_name, redirect_uris, client_secret_hash, token_endpoint_auth_method")
    .eq("client_id", clientId)
    .maybeSingle();
  if (error || !data) return null;
  const uris = Array.isArray(data.redirect_uris) ? data.redirect_uris.filter((uri): uri is string => typeof uri === "string") : [];
  const method = data.token_endpoint_auth_method === "client_secret_post" ? "client_secret_post" : "none";
  return {
    clientId: String(data.client_id),
    clientName: typeof data.client_name === "string" ? data.client_name : null,
    redirectUris: uris,
    secretHash: typeof data.client_secret_hash === "string" ? data.client_secret_hash : null,
    authMethod: method,
  };
}

export function clientAcceptsRedirect(client: OAuthClient, redirectUri: string): boolean {
  return client.redirectUris.includes(redirectUri);
}

export function assertClientSecret(client: OAuthClient, secret: string | null): void {
  if (client.authMethod === "none") return;
  if (!secret || !client.secretHash || !hashesMatch(hashApiKey(secret), client.secretHash)) {
    throw new OAuthError("invalid_client", "Client authentication failed.", 401);
  }
}

export async function issueAuthorizationCode(input: {
  client: OAuthClient;
  userId: string;
  redirectUri: string;
  codeChallenge: string;
  scope: string;
}): Promise<string> {
  const code = `vmx_code_${randomBytes(32).toString("base64url")}`;
  const admin = createAdminClient();
  const { error } = await admin.from("oauth_codes").insert({
    code_hash: hashApiKey(code),
    client_id: input.client.clientId,
    user_id: input.userId,
    redirect_uri: input.redirectUri,
    code_challenge: input.codeChallenge,
    code_challenge_method: "S256",
    scope: input.scope,
    expires_at: new Date(Date.now() + CODE_TTL_MS).toISOString(),
  });
  if (error) throw new OAuthError("server_error", "Could not start the sign-in.");
  return code;
}

export async function exchangeAuthorizationCode(input: {
  code: string;
  client: OAuthClient;
  redirectUri: string;
  codeVerifier: string;
}): Promise<TokenResponse> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("oauth_codes")
    .update({ used_at: now })
    .eq("code_hash", hashApiKey(input.code))
    .eq("client_id", input.client.clientId)
    .eq("redirect_uri", input.redirectUri)
    .is("used_at", null)
    .gt("expires_at", now)
    .select("user_id, code_challenge, scope")
    .maybeSingle();
  if (error || !data) throw new OAuthError("invalid_grant", "That authorization code is invalid or expired.");
  if (!verifyCodeChallenge(input.codeVerifier, String(data.code_challenge))) {
    throw new OAuthError("invalid_grant", "PKCE verification failed.");
  }
  return insertAccessToken({
    client: input.client,
    userId: String(data.user_id),
    scope: typeof data.scope === "string" ? data.scope : supportedScope(null),
  });
}

export async function refreshAccessToken(input: { refreshToken: string; client: OAuthClient }): Promise<TokenResponse> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from("oauth_tokens")
    .update({ revoked_at: now })
    .eq("refresh_token_hash", hashApiKey(input.refreshToken))
    .eq("client_id", input.client.clientId)
    .is("revoked_at", null)
    .select("user_id, scope, client_name")
    .maybeSingle();
  if (error || !data) throw new OAuthError("invalid_grant", "That refresh token is invalid or revoked.");
  return insertAccessToken({
    client: { ...input.client, clientName: typeof data.client_name === "string" ? data.client_name : input.client.clientName },
    userId: String(data.user_id),
    scope: typeof data.scope === "string" ? data.scope : supportedScope(null),
  });
}

export async function findOauthAccessToken(
  token: string,
): Promise<{ id: string; userId: string; clientName: string | null } | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("oauth_tokens")
    .select("id, user_id, client_name, expires_at, revoked_at")
    .eq("token_hash", hashApiKey(token))
    .maybeSingle();
  if (error || !data) return null;
  if (data.revoked_at) return null;
  if (typeof data.expires_at === "string" && Date.parse(data.expires_at) <= Date.now()) return null;
  await admin.from("oauth_tokens").update({ last_used_at: new Date().toISOString() }).eq("id", data.id);
  return {
    id: String(data.id),
    userId: String(data.user_id),
    clientName: typeof data.client_name === "string" ? data.client_name : null,
  };
}

export function authorizationServerMetadata() {
  const issuer = appUrl();
  return {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/api/oauth/token`,
    registration_endpoint: `${issuer}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    authorization_response_iss_parameter_supported: true,
    token_endpoint_auth_methods_supported: ["none", "client_secret_post"],
    scopes_supported: ["maps:read", "maps:write"],
  };
}

export function protectedResourceMetadata() {
  const issuer = appUrl();
  return {
    resource: `${issuer}/api/mcp`,
    authorization_servers: [issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: ["maps:read", "maps:write"],
  };
}

export function wwwAuthenticate(): string {
  return `Bearer resource_metadata="${appUrl()}/.well-known/oauth-protected-resource"`;
}

export class OAuthError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}

interface TokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
}

async function insertAccessToken(input: { client: OAuthClient; userId: string; scope: string }): Promise<TokenResponse> {
  const accessToken = `vmx_oauth_${randomBytes(32).toString("base64url")}`;
  const refreshToken = `vmx_refresh_${randomBytes(32).toString("base64url")}`;
  const admin = createAdminClient();
  const { error } = await admin.from("oauth_tokens").insert({
    token_hash: hashApiKey(accessToken),
    refresh_token_hash: hashApiKey(refreshToken),
    client_id: input.client.clientId,
    client_name: input.client.clientName,
    user_id: input.userId,
    scope: input.scope,
    expires_at: new Date(Date.now() + ACCESS_TTL_MS).toISOString(),
  });
  if (error) throw new OAuthError("server_error", "Could not issue an access token.");
  return {
    access_token: accessToken,
    token_type: "Bearer",
    expires_in: ACCESS_TTL_MS / 1000,
    refresh_token: refreshToken,
    scope: input.scope,
  };
}
