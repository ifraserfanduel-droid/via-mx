"use client";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { Button } from "@/components/ui";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div className="space-y-4">
        <ViaMxLogo variant="stacked" markSize={56} className="mx-auto" />
        <h1 className="font-serif text-4xl">Hit a snag.</h1>
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
