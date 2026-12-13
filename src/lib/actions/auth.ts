"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { safeNext } from "@/lib/auth/safe-next";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

async function origin() {
  const headerStore = await headers();
  return headerStore.get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function signInWithPasswordAction(email: string, password: string, nextPath?: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false as const, error: error.message };
  redirect(safeNext(nextPath));
}

export async function signUpWithPasswordAction(email: string, password: string, nextPath?: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  if (password.length < 8) return { ok: false as const, error: "Use at least 8 characters." };
  const next = safeNext(nextPath);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { ok: false as const, error: error.message };
  if (data.session) redirect(next);
  return { ok: true as const, message: "Check your email to confirm the account, then sign in." };
}

export type OAuthProvider = "google" | "apple";

export async function signInWithOAuthAction(provider: OAuthProvider, nextPath?: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  const next = safeNext(nextPath);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { ok: false as const, error: error.message };
  if (!data.url) return { ok: false as const, error: "Could not start sign in." };
  redirect(data.url);
}

export async function sendMagicLinkAction(email: string, nextPath?: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  const next = safeNext(nextPath);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, message: "Check your email for the sign-in link." };
}

export async function signOutAction() {
  if (!isSupabaseConfigured()) redirect("/");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
