"use client";

import type { PreferredAi } from "@/lib/ai/launch";
import { AiBrandLogos } from "@/components/ui/ai-brand-logos";

export function MapControlRail({
  onAskAi,
  onPing,
  onShareLocation,
  showPing,
  pingBusy,
  tucked,
  raised,
  covered = false,
  preferredAi = null,
}: {
  onAskAi: () => void;
  onPing?: () => void;
  onShareLocation?: () => void;
  showPing: boolean;
  pingBusy?: boolean;
  tucked: boolean;
  raised: boolean;
  covered?: boolean;
  preferredAi?: PreferredAi | null;
}) {
  const bottomClass = tucked
    ? "max-lg:hidden"
    : raised
      ? "bottom-[calc(6.75rem+0.75rem)]"
      : "bottom-[calc(48dvh+0.75rem)] lg:bottom-5";

  return (
    <div
      className={`pointer-events-none absolute right-3 z-40 flex flex-col items-end gap-2 text-sm lg:right-4 ${covered ? "max-lg:hidden" : ""} ${bottomClass}`}
      data-map-control-rail
    >
      {onShareLocation ? (
        <button type="button" className="map-float pointer-events-auto text-xs" onClick={onShareLocation}>
          Share location
        </button>
      ) : null}
      <button type="button" className="map-float map-float-dark pointer-events-auto" onClick={onAskAi} data-ask-ai-rail>
        <span className="text-[#E54877]" aria-hidden>
          ✦
        </span>
        {preferredAi ? <AiBrandLogos size={14} provider={preferredAi} /> : null}
        AI
      </button>
      {showPing && onPing ? (
        <button type="button" className="map-float pointer-events-auto text-xs" disabled={pingBusy} onClick={onPing}>
          Ping
        </button>
      ) : null}
    </div>
  );
}