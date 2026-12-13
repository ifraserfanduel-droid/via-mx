import { relativeTime, type PersonPin } from "@/lib/collab/model";

export function PersonCard({ pin, onClose }: { pin: PersonPin; onClose: () => void }) {
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;
  return (
    <div className="absolute left-3 top-36 z-30 w-64 rounded-2xl bg-card p-3 shadow-md" data-person-card={pin.name}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-medium">{pin.name}</p>
          <p className="text-xs text-muted">{relativeTime(pin.updatedAt)}</p>
        </div>
        <button type="button" className="text-sm text-muted" onClick={onClose} aria-label="Close">
          Close
        </button>
      </div>
      {pin.statusNote ? <p className="mt-2 text-sm">{pin.statusNote}</p> : null}
      <a className="mt-3 inline-flex text-sm font-medium text-sea" href={directions} target="_blank" rel="noreferrer">
        Directions
      </a>
    </div>
  );
}

export function PersonAvatar({
  name,
  initials,
  color,
  live,
  selected,
}: {
  name: string;
  initials: string;
  color: string;
  live: boolean;
  selected?: boolean;
}) {
  return (
    <span className="relative grid h-11 w-11 place-items-center" data-live-pin={name}>
      <span
        className={`absolute inset-0 rounded-full ${live ? "animate-pulse opacity-50" : "opacity-20"}`}
        style={{ background: color }}
      />
      <span
        className={`relative grid h-9 w-9 place-items-center rounded-full text-[11px] font-semibold text-white shadow-md ring-2 ${selected ? "ring-ink" : "ring-white"}`}
        style={{ background: color }}
      >
        {initials}
      </span>
    </span>
  );
}
