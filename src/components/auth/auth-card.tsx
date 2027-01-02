import type { ReactNode } from "react";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper px-5 py-10">
      <div className="w-full max-w-sm rounded-3xl bg-card p-6 shadow-[var(--shadow)]">
        <ViaMxLogo variant="stacked" markSize={56} />
        <h1 className="mt-2 font-serif text-3xl tracking-tight">{title}</h1>
        <div className="mt-3 space-y-4">{children}</div>
      </div>
    </main>
  );
}
