import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { Opening } from "@/components/shell/opening";
import { Button } from "@/components/ui";
import { getActor } from "@/lib/auth/context";
import { OAuthError, type AuthorizeRequest, type OAuthClient } from "@/lib/auth/oauth";
import { resolveAuthorizeRequest } from "@/lib/auth/oauth-request";
import { safeNext } from "@/lib/auth/safe-next";
import { isSupabaseConfigured } from "@/lib/env";

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<Opening label="Preparing sign in" />}>
      <Authorize searchParams={searchParams} />
    </Suspense>
  );
}

async function Authorize({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const raw = await searchParams;
  if (typeof raw.error === "string") {
    return <ConsentShell title="Could not connect">{raw.error}</ConsentShell>;
  }
  const fields = flatten(raw);
  const returnPath = `/oauth/authorize?${new URLSearchParams(fields).toString()}`;
  if (!isSupabaseConfigured()) {
    return <ConsentShell title="Sign-in is not ready">Connect Supabase before an AI app can sign in to Via-MX.</ConsentShell>;
  }
  const prepared = await prepareConsent(fields, returnPath);
  if (!prepared.ok) return <ConsentShell title="Could not connect">{prepared.error}</ConsentShell>;
  const name = prepared.client.clientName || "An AI app";
  return (
    <ConsentShell title={`${name} wants to connect to your Via-MX maps`}>
      <p className="text-sm leading-6 text-muted">
        Signed in as {prepared.email}. Allowing access lets this app:
      </p>
      <ul className="mt-3 space-y-1 text-sm leading-6">
        <li>View and create your maps</li>
        <li>Add places and emoji lists</li>
        <li>Update trip itineraries</li>
        <li>Mark places you have visited</li>
      </ul>
      <form action="/api/oauth/authorize" method="post" className="mt-5 flex flex-wrap gap-2">
        <Hidden name="client_id" value={prepared.request.clientId} />
        <Hidden name="redirect_uri" value={prepared.request.redirectUri} />
        <Hidden name="response_type" value="code" />
        <Hidden name="code_challenge" value={prepared.request.codeChallenge} />
        <Hidden name="code_challenge_method" value="S256" />
        <Hidden name="scope" value={prepared.request.scope} />
        {prepared.request.state ? <Hidden name="state" value={prepared.request.state} /> : null}
        <Button type="submit" name="decision" value="allow">
          Allow access
        </Button>
        <Button type="submit" name="decision" value="deny" variant="line">
          Cancel
        </Button>
      </form>
        <p className="mt-4 text-xs text-muted">You can disconnect this app later from Connect AI.</p>
        <p className="mt-2 text-xs leading-5 text-muted">
          After you allow access, come back to Via-MX. A short message will be ready to paste into a new chat.
        </p>
    </ConsentShell>
  );
}

async function prepareConsent(
  fields: Record<string, string>,
  returnPath: string,
): Promise<{ ok: false; error: string } | { ok: true; request: AuthorizeRequest; client: OAuthClient; email: string }> {
  try {
    const { request, client } = await resolveAuthorizeRequest(fields);
    const actor = await getActor();
    if (!actor || actor.mode !== "supabase") {
      redirect(`/login?next=${encodeURIComponent(safeNext(returnPath))}`);
    }
    return { ok: true, request, client, email: actor.email ?? "your Via-MX account" };
  } catch (error) {
    if (!(error instanceof OAuthError)) throw error;
    return { ok: false, error: error.message };
  }
}

function flatten(raw: Record<string, string | string[] | undefined>): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") fields[key] = value;
    else if (Array.isArray(value) && typeof value[0] === "string") fields[key] = value[0];
  }
  return fields;
}

function Hidden({ name, value }: { name: string; value: string }) {
  return <input type="hidden" name={name} value={value} />;
}

function ConsentShell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-5 py-10">
      <div className="w-full max-w-md rounded-3xl bg-card p-6 shadow-[var(--shadow)]">
        <ViaMxLogo variant="stacked" markSize={56} />
        <h1 className="mt-2 font-serif text-3xl tracking-tight">{title}</h1>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}
