import { isKnownConnectorCallback } from "@via-mx/shared/ai/connector-callbacks";

import { getActorFromBearer } from "@/lib/auth/context";
import { issueAuthorizationCode, OAuthError } from "@/lib/auth/oauth";
import { redirectWithQuery, resolveAuthorizeRequest } from "@/lib/auth/oauth-request";

/**
 * Lets the mobile app approve an AI connector with its own sign-in.
 * Accepts only a bearer token: browsers cannot attach one across sites, so a web page cannot forge an approval.
 */
export async function POST(request: Request) {
  const actor = await getActorFromBearer(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(body ?? {})) {
    if (typeof value === "string") fields[key] = value;
  }
  try {
    const { request: authRequest, client } = await resolveAuthorizeRequest(fields);
    if (!isKnownConnectorCallback(authRequest.redirectUri)) {
      return Response.json({ error: "Finish connecting on the Via-MX web page." }, { status: 400 });
    }
    const code = await issueAuthorizationCode({
      client,
      userId: actor.userId,
      redirectUri: authRequest.redirectUri,
      codeChallenge: authRequest.codeChallenge,
      scope: authRequest.scope,
    });
    const redirectUrl = redirectWithQuery(authRequest.redirectUri, {
      code,
      ...(authRequest.state ? { state: authRequest.state } : {}),
    });
    return Response.json({ redirectUrl });
  } catch (error) {
    if (error instanceof OAuthError) return Response.json({ error: error.message }, { status: 400 });
    return Response.json({ error: "Via-MX could not connect that app." }, { status: 500 });
  }
}
