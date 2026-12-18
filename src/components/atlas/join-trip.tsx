"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { StoredIcon } from "@/components/icons/icon";
import { Button } from "@/components/ui";
import type { InvitePreview } from "@/lib/collab/model";

export function JoinTrip({ token, preview }: { token: string; preview: InvitePreview }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const roleLabel = preview.role === "viewer" ? "view" : "edit";

  async function join() {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/invites/${token}/accept`, { method: "POST" });
    const body = (await response.json().catch(() => null)) as { mapId?: string; error?: string; login?: string } | null;
    if (response.status === 401 && body?.login) {
      router.push(body.login);
      return;
    }
    if (!response.ok || !body?.mapId) {
      setBusy(false);
      setError(body?.error ?? "Could not join this trip.");
      return;
    }
    router.push(`/?map=${encodeURIComponent(body.mapId)}`);
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-12">
      <ViaMxLogo variant="stacked" markSize={64} />
      <div>
        <p className="text-3xl" aria-hidden>
          <StoredIcon value={preview.coverEmoji} size={28} />
        </p>
        <h1 className="mt-2 font-serif text-4xl tracking-tight" data-join-title>
          {preview.title}
        </h1>
        {preview.destination ? <p className="mt-1 text-muted">{preview.destination}</p> : null}
      </div>
      <p className="text-sm leading-6">
        {preview.inviterName} invited you to {roleLabel} this trip.
      </p>
      {preview.expired ? (
        <p className="text-sm text-danger">This invite link is no longer active.</p>
      ) : (
        <Button disabled={busy} onClick={() => void join()}>
          {busy ? "Joining…" : "Join trip"}
        </Button>
      )}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </main>
  );
}
