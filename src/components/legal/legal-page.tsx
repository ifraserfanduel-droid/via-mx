import Link from "next/link";
import type { ReactNode } from "react";

import { LegalLinks } from "@/components/legal/legal-links";

export const CONTACT_EMAIL = "ifraservc@gmail.com";

export function LegalPage({ title, updated, children }: { title: string; updated?: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 [&_h2]:mt-8 [&_h2]:text-lg [&_li]:mt-1 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
      <Link className="text-sm text-muted underline" href="/">Via-MX</Link>
      <h1 className="mt-4 text-2xl">{title}</h1>
      {updated ? <p className="text-sm text-muted">Last updated {updated}</p> : null}
      {children}
      <div className="mt-10">
        <LegalLinks />
      </div>
    </main>
  );
}

export function ContactLink() {
  return (
    <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>
      {CONTACT_EMAIL}
    </a>
  );
}
