import Link from "next/link";

export function LegalLinks() {
  return (
    <p className="mt-4 flex justify-center gap-6 text-sm text-muted">
      <Link className="underline" href="/terms">Terms</Link>
      <Link className="underline" href="/privacy">Privacy</Link>
      <Link className="underline" href="/support">Support</Link>
    </p>
  );
}
