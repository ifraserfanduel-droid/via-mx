"use client";

import { useState, type FormEvent } from "react";

import { Button, Field, controlClass } from "@/components/ui";
import { sendMagicLinkAction, signInWithPasswordAction, signUpWithPasswordAction } from "@/lib/actions/auth";

export function LoginForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setMessage(null);
    const result =
      mode === "signin"
        ? await signInWithPasswordAction(email, password)
        : await signUpWithPasswordAction(email, password);
    setPending(false);
    if ("message" in result && result.ok) setMessage(result.message);
    if (!result.ok) setError(result.error);
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-sea px-10 py-10 text-white lg:flex">
        <p className="font-serif text-4xl tracking-tight">Fieldnote</p>
        <div>
          <p className="max-w-md font-serif text-5xl leading-tight">Maps your own AI can keep.</p>
          <p className="mt-4 max-w-md text-white/80">
            Trips, hometown guides, emoji pins, and day routes. Connect Cursor, Claude, or Grok over MCP.
          </p>
        </div>
        <p className="text-sm text-white/70">🌮 Food · ☕ Coffee · 🏛️ Sights</p>
      </section>
      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-sm space-y-5">
          <div className="lg:hidden">
            <p className="font-serif text-4xl">Fieldnote</p>
            <p className="mt-2 text-sm text-muted">Maps your own AI can keep.</p>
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
            {error ? <p className="text-sm text-danger">{error}</p> : null}
            {message ? <p className="text-sm text-sea">{message}</p> : null}
            <Button type="submit" className="w-full" disabled={pending}>
              {mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <Button
            variant="line"
            className="w-full"
            disabled={pending || email.trim().length === 0}
            onClick={async () => {
              setPending(true);
              setError(null);
              const result = await sendMagicLinkAction(email);
              setPending(false);
              if (!result.ok) setError(result.error);
              else setMessage(result.message);
            }}
          >
            Email me a magic link
          </Button>
        </div>
      </section>
    </div>
  );
}
