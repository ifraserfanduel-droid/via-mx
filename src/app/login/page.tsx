import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Opening } from "@/components/shell/opening";
import { LoginForm } from "@/components/auth/login-form";
import { getActor } from "@/lib/auth/context";
import { safeNext } from "@/lib/auth/safe-next";
import { isSupabaseConfigured } from "@/lib/env";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<Opening label="Preparing sign in" />}>
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  await connection();
  const query = await searchParams;
  const next = safeNext(Array.isArray(query.next) ? query.next[0] : query.next);
  const initialError = Array.isArray(query.error) ? query.error[0] : query.error;
  if (!isSupabaseConfigured()) redirect(next === "/" ? "/" : next);
  const actor = await getActor();
  if (actor) redirect(next);
  return <LoginForm nextPath={next} initialError={initialError ?? null} />;
}
