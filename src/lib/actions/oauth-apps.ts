"use server";

import { cookies } from "next/headers";

import { getActor } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";

export interface ConnectedApp {
  id: string;
  clientName: string;
  scope: string | null;
  createdAt: string;
  lastUsedAt: string | null;
}

export async function listConnectedAppsAction(): Promise<{ ok: true; data: ConnectedApp[] } | { ok: false; error: string }> {
  const actor = await getActor();
  if (!actor) return { ok: false, error: "Sign in to see connected apps." };
  if (actor.mode !== "supabase") return { ok: true, data: [] };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("oauth_tokens")
    .select("id, client_name, scope, created_at, last_used_at, expires_at")
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });
  if (error) return { ok: false, error: "Connected apps are unavailable until the OAuth migration is applied." };
  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      id: String(row.id),
      clientName: typeof row.client_name === "string" && row.client_name.trim() ? row.client_name : "AI app",
      scope: typeof row.scope === "string" ? row.scope : null,
      createdAt: String(row.created_at),
      lastUsedAt: typeof row.last_used_at === "string" ? row.last_used_at : null,
    })),
  };
}

export async function clearConnectedHintAction(): Promise<void> {
  const jar = await cookies();
  jar.delete("via-mx-connected");
}

export async function disconnectAppAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const actor = await getActor();
  if (!actor || actor.mode !== "supabase") return { ok: false, error: "Sign in to disconnect an app." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("oauth_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .is("revoked_at", null)
    .select("id")
    .maybeSingle();
  if (error || !data) return { ok: false, error: "That app is already disconnected." };
  return { ok: true };
}
