"use client";

import { ViaIcon } from "@/components/icons/icon";
import type { PreferredAi } from "@/lib/ai/launch";
import { AiBrandLogos } from "@/components/ui/ai-brand-logos";

export function MapControlRail({
  onAskAi,
  onPing,
  onShareLocation,
  showPing,
  pingBusy,
  tucked,
  covered = false,
  preferredAi = null,
}: {
  onAskAi: () => void;
  onPing?: () => void;
  onShareLocation?: () => void;
  showPing: boolean;
  pingBusy?: boolean;
  tucked: boolean;
  covered?: boolean;
  preferredAi?: PreferredAi | null;
}) {
  /* Clear the peek sheet (7.5rem) + comfortable gap; keep above home-indicator safe area. */
  const bottomClass = tucked
    ? "max-lg:hidden"
    : "bottom-[calc(7.5rem+0.75rem+env(safe-area-inset-bottom,0px))] lg:bottom-[calc(1.25rem+env(safe-area-inset-bottom,0px))]";

  return (
    <div
      className={`pointer-events-none absolute right-3 z-40 flex flex-col items-end gap-2 text-sm lg:right-4 ${covered || tucked ? "max-lg:hidden" : ""} ${bottomClass}`}
      data-map-control-rail
    >
      {onShareLocation ? (
        <button type="button" className="map-float pointer-events-auto text-xs" onClick={onShareLocation}>
          Share location
        </button>
      ) : null}
      <button
        type="button"
        className="map-float map-float-ask pointer-events-auto"
        onClick={onAskAi}
        data-ask-ai-rail
        aria-label="Ask AI"
      >
        <ViaIcon name="ai" size={18} />
        {preferredAi ? <AiBrandLogos size={14} provider={preferredAi} /> : null}
        Ask AI
      </button>
      {showPing && onPing ? (
        <button type="button" className="map-float pointer-events-auto text-xs" disabled={pingBusy} onClick={onPing}>
          Ping
        </button>
      ) : null}
    </div>
  );
}