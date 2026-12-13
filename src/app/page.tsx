import { Suspense } from "react";
import { cookies } from "next/headers";

import { AtlasApp } from "@/components/atlas/atlas-app";
import { Opening } from "@/components/shell/opening";
import { loadBoot } from "@/lib/actions/atlas";

export default function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<Opening label="Opening your atlas" />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const boot = await loadBoot();
  const params = await searchParams;
  const jar = await cookies();
  const hint = jar.get("via-mx-connected")?.value ?? null;
  const openPaste = params.connected === "1" || Boolean(hint);
  const initialMapId = typeof params.map === "string" ? params.map : null;
  return <AtlasApp boot={boot} startOnPaste={openPaste} connectedClient={hint} initialMapId={initialMapId} />;
}
