import "server-only";

import {
  clientAcceptsRedirect,
  getOauthClient,
  OAuthError,
  supportedScope,
  type AuthorizeRequest,
  type OAuthClient,
} from "@/lib/auth/oauth";
import { isViaMxResource } from "@/lib/auth/oauth-params";
import { appUrl } from "@/lib/env";

const CHALLENGE = /^[A-Za-z0-9_-]{43,128}$/;

export function fieldsFromSearch(params: URLSearchParams): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, value] of params.entries()) fields[key] = value;
  return fields;
}

export function parseAuthorizeFields(fields: Record<string, string>): AuthorizeRequest {
  if ((fields.response_type ?? "") !== "code") {
    throw new OAuthError("unsupported_response_type", "response_type must be code.");
  }
  const method = fields.code_challenge_method || "S256";
  if (method !== "S256") throw new OAuthError("invalid_request", "code_challenge_method must be S256.");
  if (!fields.code_challenge || !CHALLENGE.test(fields.code_challenge)) {
    throw new OAuthError("invalid_request", "A S256 code_challenge is required.");
  }
  if (!fields.client_id || !fields.redirect_uri) {
    throw new OAuthError("invalid_request", "client_id and redirect_uri are required.");
  }
  const state = fields.state?.trim() || null;
  if (state && (state.length > 512 || /[\r\n]/.test(state))) {
    throw new OAuthError("invalid_request", "state is not valid.");
  }
  if (fields.resource && !isViaMxResource(fields.resource, appUrl())) {
    throw new OAuthError("invalid_target", "That request is not for Via-MX.");
  }
  return {
    clientId: fields.client_id,
    redirectUri: fields.redirect_uri,
    responseType: "code",
    codeChallenge: fields.code_challenge,
    codeChallengeMethod: "S256",
    state,
    scope: supportedScope(fields.scope),
  };
}

export async function resolveAuthorizeRequest(fields: Record<string, string>): Promise<{
  request: AuthorizeRequest;
  client: OAuthClient;
}> {
  const request = parseAuthorizeFields(fields);
  const client = await getOauthClient(request.clientId);
  if (!client) throw new OAuthError("invalid_client", "Unknown client.", 401);
  if (!clientAcceptsRedirect(client, request.redirectUri)) {
    throw new OAuthError("invalid_request", "redirect_uri is not registered for this client.");
  }
  return { request, client };
}

export function redirectWithQuery(redirectUri: string, params: Record<string, string>): string {
  const url = new URL(redirectUri);
  // Names who is answering, so an app connected to several services can spot a swapped reply (RFC 9207).
  url.searchParams.set("iss", appUrl());
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return url.toString();
}
