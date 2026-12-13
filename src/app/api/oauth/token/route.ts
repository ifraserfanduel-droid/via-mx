import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import {
  OAuthError,
  assertClientSecret,
  exchangeAuthorizationCode,
  getOauthClient,
  refreshAccessToken,
} from "@/lib/auth/oauth";
import { oauthJson, oauthOptions } from "@/lib/auth/oauth-http";

export function OPTIONS() {
  return oauthOptions();
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return oauthJson({ error: "server_error", error_description: "Via-MX sign-in is not configured yet." }, 503);
  }
  try {
    const fields = await readFields(request);
    const client = await getOauthClient(fields.client_id ?? "");
    if (!client) throw new OAuthError("invalid_client", "Unknown client.", 401);
    assertClientSecret(client, fields.client_secret ?? null);
    if (fields.grant_type === "authorization_code") {
      if (!fields.code || !fields.redirect_uri || !fields.code_verifier) {
        throw new OAuthError("invalid_request", "code, redirect_uri, and code_verifier are required.");
      }
      const token = await exchangeAuthorizationCode({
        code: fields.code,
        client,
        redirectUri: fields.redirect_uri,
        codeVerifier: fields.code_verifier,
      });
      return oauthJson(token);
    }
    if (fields.grant_type === "refresh_token") {
      if (!fields.refresh_token) throw new OAuthError("invalid_request", "refresh_token is required.");
      const token = await refreshAccessToken({ refreshToken: fields.refresh_token, client });
      return oauthJson(token);
    }
    throw new OAuthError("unsupported_grant_type", "grant_type must be authorization_code or refresh_token.");
  } catch (error) {
    if (error instanceof OAuthError) {
      return oauthJson({ error: error.code, error_description: error.message }, error.status);
    }
    return oauthJson({ error: "server_error", error_description: "Token request failed." }, 500);
  }
}

async function readFields(request: Request): Promise<Record<string, string>> {
  const type = request.headers.get("content-type") ?? "";
  if (type.includes("application/json")) {
    const json = (await request.json()) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(json).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  }
  const form = await request.formData();
  const fields: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") fields[key] = value;
  }
  return fields;
}
