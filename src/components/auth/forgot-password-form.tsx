"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { AuthCard } from "@/components/auth/auth-card";
import { Button, Field, controlClass } from "@/components/ui";
import { sendPasswordResetAction } from "@/lib/actions/auth";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    const result = await sendPasswordResetAction(email);
    setPending(false);
    if (result.ok) setSentTo(email.trim());
    else setError(result.error);
  }

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <p className="text-sm leading-6" role="status">
          If <span className="font-semibold">{sentTo}</span> has a Via-MX account, a link to choose a new password is on its way.
        </p>
        <p className="text-sm leading-6 text-muted">
          Nothing after a few minutes? Check your junk folder, or sign in with Google or Apple.
        </p>
        <Link href="/login" className="block text-sm underline">
          Back to sign in
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Forgot your password?">
      <p className="text-sm leading-6 text-muted">Enter your email and we&apos;ll send you a link to choose a new one.</p>
      <form className="space-y-3" onSubmit={submit}>
        <Field label="Email">
          <input className={controlClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </Field>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Sending" : "Send the link"}
        </Button>
      </form>
      <Link href="/login" className="block text-sm underline">
        Back to sign in
      </Link>
    </AuthCard>
  );
}
