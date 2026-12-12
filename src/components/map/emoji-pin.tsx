export function EmojiPin({
  emoji,
  color,
  visited,
  selected,
}: {
  emoji: string;
  color: string;
  visited: boolean;
  selected: boolean;
}) {
  return (
    <span className={`relative block ${selected ? "z-10 scale-110" : ""}`} aria-hidden>
      <span
        className={`grid h-11 w-11 place-items-center rounded-full border-2 border-white text-lg shadow-md ${selected ? "ring-2 ring-ink" : ""}`}
        style={{ background: color }}
      >
        {emoji}
      </span>
      {visited ? (
        <span className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-sea text-[10px] font-bold text-white">
          ✓
        </span>
      ) : null}
    </span>
  );
}
