"use client";

import { useState } from "react";

import { Button } from "@/components/ui";

export function DeleteAccountButton() {
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setPending(true);
    setError(null);
    const response = await fetch("/api/account", { method: "DELETE" }).catch(() => null);
    if (response?.ok) {
      window.location.assign("/login");
      return;
    }
    const body = (await response?.json().catch(() => null)) as { error?: string } | null | undefined;
    setError(body?.error ?? "Could not delete your account. Please try again.");
    setPending(false);
  }

  if (!confirming) {
    return (
      <Button type="button" variant="line" className="mt-4" onClick={() => setConfirming(true)}>
        Delete account
      </Button>
    );
  }

  return (
    <div className="mt-4">
      <p className="text-sm">
        This permanently deletes your account, your profile and every trip and city guide you host, including for people
        you shared them with. It can&apos;t be undone.
      </p>
      <div className="mt-2 flex gap-2">
        <Button type="button" variant="line" disabled={pending} onClick={() => void remove()}>
          {pending ? "Deleting" : "Delete permanently"}
        </Button>
        <Button type="button" variant="line" disabled={pending} onClick={() => setConfirming(false)}>
          Cancel
        </Button>
      </div>
      {error ? <p role="alert" className="mt-2 text-sm">{error}</p> : null}
    </div>
  );
}
