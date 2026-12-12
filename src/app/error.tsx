"use client";

import { Button } from "@/components/ui";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-paper px-6 text-center">
      <div className="space-y-4">
        <h1 className="font-serif text-4xl">Fieldnote hit a snag.</h1>
        <Button onClick={reset}>Try again</Button>
      </div>
    </div>
  );
}
