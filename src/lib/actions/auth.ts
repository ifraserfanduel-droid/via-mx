"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

async function origin() {
  const headerStore = await headers();
  return headerStore.get("origin") ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export async function signInWithPasswordAction(email: string, password: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false as const, error: error.message };
  redirect("/");
}

export async function signUpWithPasswordAction(email: string, password: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  if (password.length < 8) return { ok: false as const, error: "Use at least 8 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: `${await origin()}/auth/callback` },
  });
  if (error) return { ok: false as const, error: error.message };
  if (data.session) redirect("/");
  return { ok: true as const, message: "Check your email to confirm the account, then sign in." };
}

export async function sendMagicLinkAction(email: string) {
  if (!isSupabaseConfigured()) return { ok: false as const, error: "Supabase is not configured." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: `${await origin()}/auth/callback` },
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
