import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { OAuthError, registerOauthClient } from "@/lib/auth/oauth";
import { oauthJson, oauthOptions } from "@/lib/auth/oauth-http";

export function OPTIONS() {
  return oauthOptions();
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return oauthJson({ error: "server_error", error_description: "Via-MX sign-in is not configured yet." }, 503);
  }
  let body: {
    redirect_uris?: unknown;
    client_name?: unknown;
    token_endpoint_auth_method?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return oauthJson({ error: "invalid_client_metadata", error_description: "Send a JSON registration body." }, 400);
  }
  const redirectUris = Array.isArray(body.redirect_uris) ? body.redirect_uris.filter((uri): uri is string => typeof uri === "string") : [];
  try {
    const { client, clientSecret } = await registerOauthClient({
      redirectUris,
      clientName: typeof body.client_name === "string" ? body.client_name : null,
      authMethod: typeof body.token_endpoint_auth_method === "string" ? body.token_endpoint_auth_method : null,
    });
    return oauthJson(
      {
        client_id: client.clientId,
        client_name: client.clientName,
        redirect_uris: client.redirectUris,
        token_endpoint_auth_method: client.authMethod,
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        ...(clientSecret ? { client_secret: clientSecret } : {}),
      },
      201,
    );
  } catch (error) {
    if (error instanceof OAuthError) {
      return oauthJson({ error: error.code, error_description: error.message }, error.status);
    }
    return oauthJson({ error: "server_error", error_description: "Registration failed." }, 500);
  }
}
