import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { Opening } from "@/components/shell/opening";
import { LoginForm } from "@/components/auth/login-form";
import { getActor } from "@/lib/auth/context";
import { isSupabaseConfigured } from "@/lib/env";

export default function Page() {
  return (
    <Suspense fallback={<Opening label="Preparing sign in" />}>
      <LoginGate />
    </Suspense>
  );
}

async function LoginGate() {
  await connection();
  if (!isSupabaseConfigured()) redirect("/");
  const actor = await getActor();
  if (actor) redirect("/");
  return <LoginForm />;
}
