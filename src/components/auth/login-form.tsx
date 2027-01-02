"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { OAuthProviderButtons } from "@/components/auth/oauth-provider-buttons";
import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { ViaIcon } from "@/components/icons/icon";
import { Button, Field, controlClass } from "@/components/ui";
import { sendMagicLinkAction, signInWithPasswordAction, signUpWithPasswordAction } from "@/lib/actions/auth";

type MailNotice = { email: string; kind: "signup" | "magic" };

export function LoginForm({ nextPath = "/", initialError = null }: { nextPath?: string; initialError?: string | null }) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<MailNotice | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [pending, setPending] = useState(false);

  function dismissNotice() {
    setNotice(null);
    setMode("signin");
    setPassword("");
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setNotice(null);
    const result =
      mode === "signin"
        ? await signInWithPasswordAction(email, password, nextPath)
        : await signUpWithPasswordAction(email, password, nextPath);
    setPending(false);
    if ("message" in result && result.ok) setNotice({ email: email.trim(), kind: "signup" });
    if (!result.ok) setError(result.error);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-accent px-10 py-10 text-accent-ink lg:flex">
        <ViaMxLogo variant="stacked" tone="dark" markSize={84} />
        <div>
          <p className="max-w-md font-serif text-5xl leading-tight">Your AI plans it. Around everyone going.</p>
          <p className="mt-4 max-w-md text-accent-ink/90">
            Tell Via-MX what you love, then use your own AI to research trips and save the best finds to a map.
          </p>
        </div>
        <p className="flex items-center gap-3 text-sm text-accent-ink/90" data-icon-mode="mono">
          <span className="inline-flex items-center gap-1"><ViaIcon name="tacos" size={16} /> Food</span>
          <span className="inline-flex items-center gap-1"><ViaIcon name="coffee" size={16} /> Coffee</span>
          <span className="inline-flex items-center gap-1"><ViaIcon name="museum" size={16} /> Sights</span>
        </p>
      </section>
      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm space-y-5">
          <div className="lg:hidden">
            <ViaMxLogo variant="stacked" markSize={72} />
            <p className="mt-2 text-sm text-muted">Your AI plans it. Around everyone going.</p>
          </div>
          <div className="flex rounded-full bg-paper-2 p-1">
            <button type="button" className={`h-10 flex-1 rounded-full text-sm ${mode === "signin" ? "bg-card" : ""}`} onClick={() => setMode("signin")}>
              Sign in
            </button>
            <button type="button" className={`h-10 flex-1 rounded-full text-sm ${mode === "signup" ? "bg-card" : ""}`} onClick={() => setMode("signup")}>
              Create account
            </button>
          </div>
          <form className="space-y-3" onSubmit={submitPassword}>
            <Field label="Email">
              <input className={controlClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </Field>
            <Field label="Password">
              <input className={controlClass} type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(event) => setPassword(event.target.value)} required />
            </Field>
            {mode === "signin" ? (
              <Link href="/forgot-password" className="inline-block text-sm text-muted underline">
                Forgot password?
              </Link>
            ) : null}
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={pending}>
              {mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-line" />
            <span className="text-xs text-muted">or</span>
            <div className="h-px flex-1 bg-line" />
          </div>
          <OAuthProviderButtons nextPath={nextPath} disabled={pending} onError={setError} />
          <Button
            variant="line"
            className="w-full"
            disabled={pending || email.trim().length === 0}
            onClick={async () => {
              setPending(true);
              setError(null);
              const result = await sendMagicLinkAction(email, nextPath);
              setPending(false);
              if (!result.ok) setError(result.error);
              else setNotice({ email: email.trim(), kind: "magic" });
            }}
          >
            Email me a magic link
          </Button>
        </div>
      </section>
      {notice ? <MailNoticeDialog notice={notice} onClose={dismissNotice} /> : null}
    </div>
  );
}

function MailNoticeDialog({ notice, onClose }: { notice: MailNotice; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-5" role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mail-notice-title"
        className="w-full max-w-sm rounded-3xl bg-card p-6 text-center shadow-[var(--shadow)]"
      >
        <ViaMxLogo variant="stacked" markSize={56} className="mx-auto" />
        <h2 id="mail-notice-title" className="mt-2 font-serif text-4xl tracking-tight">
          Check your email
        </h2>
        <p className="mt-3 text-sm leading-6 text-ink">
          {notice.kind === "signup" ? "A confirmation link is on its way to" : "A sign-in link is on its way to"}{" "}
          <span className="font-semibold">{notice.email}</span>.
        </p>
        <p className="mt-2 text-sm leading-6 text-muted">
          {notice.kind === "signup"
            ? "Open that message and tap the link to activate your account. Then come back here and sign in."
            : "Open that message and tap the link to finish signing in."}
        </p>
        {notice.kind === "signup" ? (
          <p className="mt-2 text-sm leading-6 text-ink">
            Already have an account with this email? Then no message will come. Sign in instead, or{" "}
            <Link href="/forgot-password" className="underline">
              choose a new password
            </Link>
            .
          </p>
        ) : null}
        <Button className="mt-5 w-full" onClick={onClose}>
          {notice.kind === "signup" ? "Back to sign in" : "Done"}
        </Button>
      </div>
    </div>
  );
}
