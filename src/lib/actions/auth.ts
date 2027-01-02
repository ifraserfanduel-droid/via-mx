"use server";

import { createClient as createPlainClient } from "@supabase/supabase-js";
import { mailErrorMessage } from "@via-mx/shared/auth/mail-error";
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
  if (error) return { ok: false as const, error: mailErrorMessage(error) };
  if (data.session) redirect(next);
  return { ok: true as const, message: "Check your email to confirm the account, then sign in." };
}

export async function signInWithOAuthAction(provider: "google" | "apple", nextPath?: string) {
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
  if (error) return { ok: false as const, error: mailErrorMessage(error) };
  return { ok: true as const, message: "Check your email for the sign-in link." };
}

export async function sendPasswordResetAction(email: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  // The usual client ties a link to the browser that asked for it. People often open the email on another device.
  const supabase = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${await origin()}/reset-password`,
  });
  if (error) return { ok: false as const, error: mailErrorMessage(error) };
  return { ok: true as const };
}

export async function signOutAction() {
  if (!isSupabaseConfigured()) redirect("/");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
