"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { ViaMxLogo } from "@/components/brand/ViaMxLogo";

const variants = {
  primary: "link-btn text-rose font-semibold underline underline-offset-4 bg-transparent hover:opacity-80 px-0 h-auto min-h-[44px]",
  clay: "link-btn text-rose font-semibold underline underline-offset-4 bg-transparent",
  ghost: "link-btn text-muted font-medium underline underline-offset-4 bg-transparent",
  line: "text-ink font-medium underline underline-offset-4 bg-transparent border-0",
  danger: "link-btn text-danger font-semibold underline underline-offset-4 bg-transparent",
  solid: "inline-flex h-11 items-center justify-center gap-2 border border-line bg-card px-4 text-sm font-semibold text-ink hover:bg-paper-2",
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
      className={`transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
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
  "h-11 w-full border border-line border-b-2 bg-card px-3 text-sm text-ink outline-none placeholder:text-muted/70 focus:border-rose";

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
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" role="presentation" onMouseDown={onClose} data-modal-root>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        className="max-h-[92dvh] w-full overflow-y-auto overscroll-contain border border-line bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[var(--shadow)] [touch-action:pan-y] [-webkit-overflow-scrolling:touch] sm:max-w-lg"
        onMouseDown={(event) => event.stopPropagation()}
        onTouchMove={(event) => event.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-line pb-3">
          <h2 id="dialog-title" className="font-serif text-2xl tracking-tight">
            {title}
          </h2>
          <button type="button" className="link-btn -mr-2 min-h-11 min-w-11 shrink-0 text-muted font-semibold" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Wordmark({ tone = "auto" }: { tone?: "light" | "dark" | "auto" | "map" }) {
  return (
    <Link href="/" aria-label="Via-MX" className="inline-flex shrink-0 items-center bg-transparent">
      {tone === "map" ? (
        <img src="/logo-horizontal.svg" alt="" width={131} height={40} className="via-mx-map-logo" />
      ) : (
        <ViaMxLogo variant="horizontal" tone={tone} />
      )}
    </Link>
  );
}

export function NavTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button type="button" className="nav-tab" data-active={active ? "true" : undefined} onClick={onClick}>
      {children}
    </button>
  );
}