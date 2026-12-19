import { NextResponse } from "next/server";

import { getActorForRequest } from "@/lib/auth/context";
import { issueAuthorizationCode, OAuthError } from "@/lib/auth/oauth";
import { redirectWithQuery, resolveAuthorizeRequest } from "@/lib/auth/oauth-request";
import { safeNext } from "@/lib/auth/safe-next";
import { isSupabaseConfigured } from "@/lib/env";

export async function POST(request: Request) {
  const form = await request.formData();
  const fields: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") fields[key] = value;
  }
  const decision = fields.decision === "allow" ? "allow" : "deny";
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.redirect(new URL("/login", request.url), 303);
    }
    const { request: authRequest, client } = await resolveAuthorizeRequest(fields);
    const actor = await getActorForRequest(request);
    if (!actor || actor.mode !== "supabase") {
      const params = new URLSearchParams();
      for (const key of ["client_id", "redirect_uri", "response_type", "code_challenge", "code_challenge_method", "scope", "state"]) {
        if (fields[key]) params.set(key, fields[key]);
      }
      const next = safeNext(`/oauth/authorize?${params.toString()}`);
      return NextResponse.redirect(new URL(`/login?next=${encodeURIComponent(next)}`, request.url), 303);
    }
    if (decision === "deny") {
      const target = redirectWithQuery(authRequest.redirectUri, {
        error: "access_denied",
        error_description: "The traveler canceled access.",
        ...(authRequest.state ? { state: authRequest.state } : {}),
      });
      return NextResponse.redirect(target, 303);
    }
    const code = await issueAuthorizationCode({
      client,
      userId: actor.userId,
      redirectUri: authRequest.redirectUri,
      codeChallenge: authRequest.codeChallenge,
      scope: authRequest.scope,
    });
    const target = redirectWithQuery(authRequest.redirectUri, {
      code,
      ...(authRequest.state ? { state: authRequest.state } : {}),
    });
    const response = NextResponse.redirect(target, 303);
    response.cookies.set("via-mx-connected", (client.clientName || "AI").slice(0, 80), {
      path: "/",
      maxAge: 60 * 30,
      sameSite: "lax",
      httpOnly: true,
    });
    return response;
  } catch (error) {
    const description = error instanceof OAuthError ? error.message : "Via-MX could not connect that app.";
    return NextResponse.redirect(new URL(`/oauth/authorize?error=${encodeURIComponent(description)}`, request.url), 303);
  }
}
