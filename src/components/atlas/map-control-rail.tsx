"use client";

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
}: {
  onAskAi: () => void;
  onPing?: () => void;
  onShareLocation?: () => void;
  showPing: boolean;
  pingBusy?: boolean;
  tucked: boolean;
  raised: boolean;
  covered?: boolean;
}) {
  const bottomClass = tucked
    ? "max-lg:hidden"
    : raised
      ? "bottom-28"
      : "bottom-[calc(48dvh+0.75rem)] lg:bottom-5";

  return (
    <div
      className={`pointer-events-none absolute right-3 z-40 flex flex-col items-end gap-2 text-sm lg:right-4 ${covered ? "max-lg:hidden" : ""} ${bottomClass}`}
      data-map-control-rail
    >
      {onShareLocation ? (
        <button type="button" className="link-btn pointer-events-auto text-muted text-xs font-medium" onClick={onShareLocation}>
          Share location
        </button>
      ) : null}
      <button
        type="button"
        className="link-btn pointer-events-auto inline-flex items-center gap-1.5 text-rose"
        onClick={onAskAi}
        data-ask-ai-rail
      >
        <AiBrandLogos size={13} />
        Link AI
      </button>
      {showPing && onPing ? (
        <button type="button" className="link-btn pointer-events-auto text-rose text-xs" disabled={pingBusy} onClick={onPing}>
          Ping
        </button>
      ) : null}
    </div>
  );
}