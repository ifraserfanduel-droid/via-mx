"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

export type SheetSnap = "peek" | "full";

const PEEK_PX = 120;

function snapSheet(start: number, latest: number): SheetSnap {
  const traveled = latest - start;
  if (traveled <= -72) return "peek";
  if (traveled >= 72) return "full";
  const mid = (PEEK_PX + window.innerHeight) / 2;
  return latest >= mid ? "full" : "peek";
}

export function BottomSheet({
  sheet,
  onSheet,
  header,
  children,
}: {
  sheet: SheetSnap;
  onSheet: (next: SheetSnap) => void;
  header?: ReactNode;
  children: ReactNode;
}) {
  const sheetRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragHeight, setDragHeight] = useState<number | null>(null);
  const sheetState = useRef(sheet);
  const onSheetRef = useRef(onSheet);
  const suppressClick = useRef(false);

  useEffect(() => {
    sheetState.current = sheet;
    onSheetRef.current = onSheet;
  });

  useEffect(() => {
    const root = sheetRef.current;
    if (!root) return;
    const drag = {
      x: 0,
      y: 0,
      height: 0,
      latest: 0,
      mode: "sheet" as "sheet" | "header" | "scroll" | "watch" | "ignore",
      fromHandle: false,
    };
    let active = false;

    function heightNow() {
      return sheetRef.current?.getBoundingClientRect().height ?? PEEK_PX;
    }

    function onTouchStart(event: TouchEvent) {
      if (event.touches.length !== 1) return;
      const target = event.target as Element;
      if (target.closest("[data-modal-root], [role='dialog']")) return;
      const fromHandle = Boolean(target.closest("[data-sheet-handle]"));
      const fromHeader = Boolean(target.closest("[data-sheet-header]"));
      const fromScroll = Boolean(scrollRef.current?.contains(target));
      if (!fromHandle && !fromHeader && !fromScroll) return;
      active = true;
      drag.x = event.touches[0].clientX;
      drag.y = event.touches[0].clientY;
      drag.height = heightNow();
      drag.latest = drag.height;
      drag.fromHandle = fromHandle;
      if (fromHandle) drag.mode = "sheet";
      else if (fromHeader) drag.mode = "header";
      else if (sheetState.current === "peek") drag.mode = "watch";
      else drag.mode = "scroll";
    }

    function onTouchMove(event: TouchEvent) {
      if (!active || event.touches.length !== 1) return;
      const touch = event.touches[0];
      const dx = touch.clientX - drag.x;
      const dy = touch.clientY - drag.y;
      if (drag.mode === "header" || drag.mode === "watch") {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          drag.mode = "ignore";
          return;
        }
        drag.mode = "sheet";
        drag.y = touch.clientY;
        drag.height = heightNow();
      }
      if (drag.mode === "scroll") {
        const atTop = (scrollRef.current?.scrollTop ?? 0) <= 0;
        if (atTop && dy > 6) {
          drag.mode = "sheet";
          drag.y = touch.clientY;
          drag.height = heightNow();
        } else {
          return;
        }
      }
      if (drag.mode !== "sheet") return;
      event.preventDefault();
      const next = Math.min(window.innerHeight, Math.max(PEEK_PX, drag.height - (touch.clientY - drag.y)));
      drag.latest = next;
      setDragHeight(next);
    }

    function onTouchEnd() {
      if (!active) return;
      active = false;
      if (drag.mode !== "sheet") return;
      const moved = Math.abs(drag.latest - drag.height) > 8;
      setDragHeight(null);
      if (!moved) {
        if (!drag.fromHandle) return;
        suppressClick.current = true;
        window.setTimeout(() => {
          suppressClick.current = false;
        }, 400);
        onSheetRef.current(sheetState.current === "full" ? "peek" : "full");
        return;
      }
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 400);
      onSheetRef.current(snapSheet(drag.height, drag.latest));
    }

    function swallowClick(event: Event) {
      if (!suppressClick.current) return;
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }

    root.addEventListener("touchstart", onTouchStart, { passive: true });
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("touchend", onTouchEnd);
    root.addEventListener("touchcancel", onTouchEnd);
    root.addEventListener("click", swallowClick, true);
    return () => {
      root.removeEventListener("touchstart", onTouchStart);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("touchend", onTouchEnd);
      root.removeEventListener("touchcancel", onTouchEnd);
      root.removeEventListener("click", swallowClick, true);
    };
  }, []);

  function onHandlePointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    const startY = event.clientY;
    const startHeight = sheetRef.current?.getBoundingClientRect().height ?? PEEK_PX;
    let latest = startHeight;
    let moved = false;
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    function move(next: PointerEvent) {
      if (Math.abs(next.clientY - startY) > 6) moved = true;
      latest = Math.min(window.innerHeight, Math.max(PEEK_PX, startHeight - (next.clientY - startY)));
      setDragHeight(latest);
    }
    function up() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", up);
      handle.removeEventListener("pointercancel", up);
      setDragHeight(null);
      if (!moved) return;
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 400);
      onSheet(snapSheet(startHeight, latest));
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", up);
    handle.addEventListener("pointercancel", up);
  }

  const full = sheet === "full" && dragHeight == null;

  return (
    <section
      ref={sheetRef}
      data-bottom-sheet
      data-sheet-state={dragHeight == null ? sheet : "dragging"}
      className={`absolute inset-x-0 bottom-0 z-50 flex flex-col rounded-t-3xl border border-line bg-card shadow-[var(--shadow)] lg:hidden ${dragHeight == null ? "transition-[height] duration-200" : ""}`}
      style={{
        height: dragHeight == null ? (sheet === "full" ? "100dvh" : "7.5rem") : `${dragHeight}px`,
        paddingTop: full ? "env(safe-area-inset-top)" : undefined,
      }}
    >
      <div data-sheet-header className="shrink-0">
        <div className="relative flex h-11 items-center justify-center">
          <button
            type="button"
            data-sheet-handle
            className="flex h-11 w-16 items-center justify-center"
            aria-expanded={sheet === "full"}
            aria-label={sheet === "full" ? "Collapse panel" : "Expand panel"}
            onPointerDown={onHandlePointerDown}
            onClick={() => {
              if (suppressClick.current) return;
              onSheet(sheet === "full" ? "peek" : "full");
            }}
          >
            <span className="h-1.5 w-12 rounded-full bg-ink/20" />
          </button>
          {sheet === "full" ? (
            <button
              type="button"
              data-sheet-close
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-3 py-1 text-sm font-semibold text-sea"
              onClick={() => onSheet("peek")}
            >
              Close
            </button>
          ) : null}
        </div>
        {header}
      </div>
      <div
        ref={scrollRef}
        data-sheet-scroll
        className={`min-h-0 flex-1 ${full ? "pb-[env(safe-area-inset-bottom)]" : ""}`}
      >
        {children}
      </div>
    </section>
  );
}
