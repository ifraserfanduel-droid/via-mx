import "server-only";

import { connection } from "next/server";

import { hashApiKey } from "@/lib/auth/api-key";
import { findOauthAccessToken } from "@/lib/auth/oauth";
import { guessPlatform } from "@/lib/ai/platforms";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { getDemoRepository, getDemoToken } from "@/lib/demo/file-repo";
import type { AtlasRepository } from "@/lib/domain/repository";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseRepository } from "@/lib/supabase/repository";
import { createSupabaseWithAccessToken, isLikelySupabaseJwt } from "@/lib/supabase/access-token";
import { createClient } from "@/lib/supabase/server";

export interface Actor {
  userId: string;
  mode: "demo" | "supabase";
  email: string | null;
  displayName: string | null;
  repo: AtlasRepository;
  demoKey: string | null;
}

async function actorFromSupabaseAccessToken(accessToken: string): Promise<Actor | null> {
  if (!isLikelySupabaseJwt(accessToken) || !isSupabaseConfigured()) return null;
  const supabase = createSupabaseWithAccessToken(accessToken);
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data.user) return null;
  const profile = await supabase.from("profiles").select("display_name").eq("id", data.user.id).maybeSingle();
  const displayName =
    profile.data && typeof profile.data.display_name === "string" ? profile.data.display_name : null;
  return {
    userId: data.user.id,
    mode: "supabase",
    email: data.user.email ?? null,
    displayName,
    repo: createSupabaseRepository(supabase),
    demoKey: null,
  };
}

/** Cookie session first; else `Authorization: Bearer` Supabase access JWT (mobile app). */
export async function getActorForRequest(request: Request): Promise<Actor | null> {
  const cookieActor = await getActor();
  if (cookieActor) return cookieActor;
  return getActorFromBearer(request);
}

/** The bearer token only, ignoring any cookie session. */
export async function getActorFromBearer(request: Request): Promise<Actor | null> {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return null;
  const token = header.slice("Bearer ".length).trim();
  if (!token) return null;
  return actorFromSupabaseAccessToken(token);
}

export async function getActor(): Promise<Actor | null> {
  await connection();
  if (!isSupabaseConfigured()) {
    const repo = getDemoRepository();
    const demoKey = await getDemoToken();
    return {
      userId: DEMO_USER_ID,
      mode: "demo",
      email: null,
      displayName: "Demo traveler",
      repo,
      demoKey,
    };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const profile = await supabase.from("profiles").select("display_name").eq("id", data.user.id).maybeSingle();
  const displayName =
    profile.data && typeof profile.data.display_name === "string" ? profile.data.display_name : null;
  return {
    userId: data.user.id,
    mode: "supabase",
    email: data.user.email ?? null,
    displayName,
    repo: createSupabaseRepository(supabase),
    demoKey: null,
  };
}

function providerFromClient(name: string | null): string {
  const trimmed = name?.trim() ?? "";
  if (!trimmed) return "ai";
  return guessPlatform(trimmed) ?? trimmed.slice(0, 40);
}

export async function actorFromBearer(token: string): Promise<{ userId: string; repo: AtlasRepository; provider: string } | null> {
  if (isSupabaseConfigured() && isServiceRoleConfigured() && token.startsWith("vmx_oauth_")) {
    try {
      const oauth = await findOauthAccessToken(token);
      if (!oauth) return null;
      return {
        userId: oauth.userId,
        repo: createSupabaseRepository(createAdminClient(), oauth.userId),
        provider: providerFromClient(oauth.clientName),
      };
    } catch (error) {
      console.error("OAuth token lookup failed", error);
      return null;
    }
  }
  const keyed = await actorFromApiKey(token);
  if (!keyed) return null;
  return { ...keyed, provider: "ai" };
}

export async function actorFromApiKey(token: string): Promise<{ userId: string; repo: AtlasRepository } | null> {
  const hash = hashApiKey(token);
  if (!isSupabaseConfigured()) {
    const repo = getDemoRepository();
    const found = await repo.findActiveKeyByHash(hash);
    if (!found) return null;
    await repo.touchApiKey(found.id, new Date().toISOString());
    return { userId: found.ownerId, repo };
  }
  if (!isServiceRoleConfigured()) return null;
  const admin = createAdminClient();
  const keys = createSupabaseRepository(admin);
  const found = await keys.findActiveKeyByHash(hash);
  if (!found) return null;
  await keys.touchApiKey(found.id, new Date().toISOString());
  return { userId: found.ownerId, repo: createSupabaseRepository(admin, found.ownerId) };
}
