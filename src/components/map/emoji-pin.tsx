export function EmojiPin({
  emoji,
  color,
  visited,
  selected,
  label,
  pulse,
  art,
  recipe,
}: {
  emoji: string;
  color: string;
  visited: boolean;
  selected: boolean;
  label?: string | null;
  pulse?: boolean;
  art?: string | null;
  recipe?: string | null;
}) {
  const focus = selected || pulse;
  return (
    <span
      className={`relative block ${focus ? "z-10 scale-110" : ""}`}
      aria-hidden
      data-pin-focused={pulse ? "true" : undefined}
      data-pin-recipe={recipe || undefined}
      data-pin-emoji={art ? undefined : emoji}
    >
      {label ? (
        <span data-pin-info className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white shadow">
          {label}
        </span>
      ) : null}
      {art ? (
        <span
          className={`block h-11 w-11 drop-shadow-[0_2px_3px_rgba(15,23,42,0.35)] ${focus ? "rounded-full ring-2 ring-[#E54877]" : ""} ${pulse ? "pin-pulse" : ""}`}
          data-pin-art="pie"
          dangerouslySetInnerHTML={{ __html: art }}
        />
      ) : (
        <span
          className={`grid h-11 w-11 place-items-center rounded-full border-2 border-white text-lg shadow-md ${focus ? "ring-2 ring-[#E54877]" : ""} ${pulse ? "pin-pulse" : ""}`}
          style={{ background: color }}
        >
          {emoji}
        </span>
      )}
      {visited ? (
        <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-sea text-[10px] font-bold text-white">
          ✓
        </span>
      ) : null}
    </span>
  );
}
