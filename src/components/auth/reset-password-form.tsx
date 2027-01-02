"use client";

import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { Button, Field, controlClass } from "@/components/ui";
import { readRecoveryLink, type RecoveryLink } from "@/lib/auth/recovery-link";

type Stage = "reading" | "ready" | "expired" | "done";

export function ResetPasswordForm() {
  const link = useRef<RecoveryLink>({ ok: false });
  const [stage, setStage] = useState<Stage>("reading");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!link.current.ok) {
      link.current = readRecoveryLink(window.location.hash);
      // The link can change the password, so keep it out of the address bar and history.
      window.history.replaceState(null, "", window.location.pathname);
    }
    const next: Stage = link.current.ok ? "ready" : "expired";
    queueMicrotask(() => setStage(next));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const recovery = link.current;
    if (!recovery.ok) return setStage("expired");
    if (password.length < 8) return setError("Use at least 8 characters.");
    setPending(true);
    setError(null);
    const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const session = await client.auth.setSession({
      access_token: recovery.accessToken,
      refresh_token: recovery.refreshToken,
    });
    if (session.error) {
      setPending(false);
      return setStage("expired");
    }
    const { error: failed } = await client.auth.updateUser({ password });
    if (failed) {
      setPending(false);
      return setError(failed.message);
    }
    // Anyone who was signed in with the old password has to sign in again.
    await client.auth.signOut({ scope: "global" });
    setPending(false);
    setStage("done");
  }

  if (stage === "reading") return <AuthCard title="Choose a new password">{null}</AuthCard>;

  if (stage === "expired") {
    return (
      <AuthCard title="This link has expired">
        <p className="text-sm leading-6 text-muted">Reset links work once, and only for a short time.</p>
        <Link href="/forgot-password" className="block text-sm underline">
          Send me a new link
        </Link>
      </AuthCard>
    );
  }

  if (stage === "done") {
    return (
      <AuthCard title="Password changed">
        <p className="text-sm leading-6" role="status">
          Sign in with your email and new password.
        </p>
        <a href="viamx://login" className="grid h-11 place-items-center border-2 border-ink text-sm font-medium">
          Open the Via-MX app
        </a>
        <Link href="/login" className="block text-sm underline">
          Or sign in on the website
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password">
      <form className="space-y-3" onSubmit={submit}>
        <Field label="New password">
          <input className={controlClass} type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
        </Field>
        <p className="text-sm text-muted">At least 8 characters. You&apos;ll be signed out everywhere else.</p>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Saving" : "Save new password"}
        </Button>
      </form>
    </AuthCard>
  );
}
