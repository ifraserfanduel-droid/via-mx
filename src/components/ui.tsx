import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

const variants = {
  primary: "bg-sea text-white hover:bg-sea-deep",
  clay: "bg-clay text-white hover:bg-[#a33e22]",
  ghost: "bg-transparent text-ink hover:bg-paper-2",
  line: "border border-line bg-card text-ink hover:bg-paper",
  danger: "bg-transparent text-danger hover:bg-[#f8e8e4]",
} as const;

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      type={type}
      className={`inline-flex h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-ink">{label}</span>
      {children}
    </label>
  );
}

export const controlClass =
  "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-sea";

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6" role="presentation" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-card p-5 shadow-[var(--shadow)] sm:max-w-lg sm:rounded-3xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="dialog-title" className="font-serif text-2xl tracking-tight">
            {title}
          </h2>
          <button type="button" className="grid h-10 w-10 place-items-center rounded-full hover:bg-paper-2" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Wordmark() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-ink">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-sea text-white" aria-hidden>
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <circle cx="16" cy="16" r="7" stroke="currentColor" strokeWidth="1.7" />
          <path d="M16 7v3.2M16 21.8V25M7 16h3.2M21.8 16H25" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M16 12.2 18.2 17.4 13 19.5 16 12.2z" fill="currentColor" />
        </svg>
      </span>
      <span className="font-serif text-xl tracking-tight">Fieldnote</span>
    </Link>
  );
}
