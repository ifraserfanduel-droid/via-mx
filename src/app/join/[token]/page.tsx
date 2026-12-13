import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { JoinTrip } from "@/components/atlas/join-trip";
import { Opening } from "@/components/shell/opening";
import { getActor } from "@/lib/auth/context";
import { previewInvite } from "@/lib/collab/service";
import { isSupabaseConfigured } from "@/lib/env";

export default function Page({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<Opening label="Opening the invite" />}>
      <JoinGate params={params} />
    </Suspense>
  );
}

async function JoinGate({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const actor = await getActor();
  if (!actor && isSupabaseConfigured()) {
    redirect(`/login?next=${encodeURIComponent(`/join/${token}`)}`);
  }
  const preview = await previewInvite(token);
  if (!preview) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
        <h1 className="font-serif text-4xl tracking-tight">Invite unavailable</h1>
        <p className="mt-2 text-sm text-muted">That link has been reset or no longer exists.</p>
      </main>
    );
  }
  return <JoinTrip token={token} preview={preview} />;
}
