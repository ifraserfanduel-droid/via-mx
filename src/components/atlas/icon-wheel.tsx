"use client";

import { wheelCopies, wheelRest, wheelStart } from "@via-mx/shared/domain/wheel";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** How long the row must be still before it is moved back to its middle copy. */
const SETTLE_MS = 140;
const TURN_PX = 220;

/** One row of buttons that scrolls sideways and comes back round to the start. */
export function IconWheel({ children }: { children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const first = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState(0);
  const [rowWidth, setRowWidth] = useState(0);
  const copies = viewport > 0 ? wheelCopies(rowWidth, viewport) : 1;
  const turns = copies > 1;

  useEffect(() => {
    const node = row.current;
    const copy = first.current;
    if (!node || !copy) return;
    const observer = new ResizeObserver(() => {
      setViewport(node.clientWidth);
      setRowWidth(copy.getBoundingClientRect().width);
    });
    observer.observe(node);
    observer.observe(copy);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const node = row.current;
    if (!node || copies === 1) return;
    let settle = 0;
    node.scrollLeft = wheelStart(rowWidth, copies);
    // The repeats can be tapped, but the keyboard only visits each button once.
    node.querySelectorAll<HTMLElement>("[aria-hidden] button").forEach((button) => {
      button.tabIndex = -1;
    });
    const onScroll = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(() => {
        const next = wheelRest(node.scrollLeft, rowWidth, copies);
        if (Math.abs(next - node.scrollLeft) > 1) node.scrollLeft = next;
      }, SETTLE_MS);
    };
    node.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(settle);
      node.removeEventListener("scroll", onScroll);
    };
  }, [copies, rowWidth]);

  const turn = (direction: 1 | -1) => row.current?.scrollBy({ left: direction * TURN_PX, behavior: "smooth" });

  return (
    <div className="flex items-center">
      {turns ? <TurnButton label="Previous icons" onClick={() => turn(-1)}>‹</TurnButton> : null}
      <div
        ref={row}
        data-icon-wheel
        className="flex min-w-0 flex-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {Array.from({ length: copies }, (_, copy) => (
          // One copy is enough for a screen reader.
          <div
            key={copy}
            ref={copy === 0 ? first : undefined}
            aria-hidden={copy === (copies - 1) / 2 ? undefined : true}
            className="flex shrink-0 gap-1.5 pr-1.5"
          >
            {children}
          </div>
        ))}
      </div>
      {turns ? <TurnButton label="More icons" onClick={() => turn(1)}>›</TurnButton> : null}
    </div>
  );
}

function TurnButton({ label, onClick, children }: { label: string; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-label={label} className="hidden h-9 w-6 shrink-0 text-lg text-ink lg:block" onClick={onClick}>
      {children}
    </button>
  );
}
