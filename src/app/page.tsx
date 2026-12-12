import { Suspense } from "react";

import { AtlasApp } from "@/components/atlas/atlas-app";
import { Opening } from "@/components/shell/opening";
import { loadBoot } from "@/lib/actions/atlas";

export default function Page() {
  return (
    <Suspense fallback={<Opening label="Opening your atlas" />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const boot = await loadBoot();
  return <AtlasApp boot={boot} />;
}
