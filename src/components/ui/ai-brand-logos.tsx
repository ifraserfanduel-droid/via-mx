const icons = ["/ai/openai.svg", "/ai/anthropic.svg", "/ai/xai.svg"] as const;

export function AiBrandLogos({ size = 14, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-hidden>
      {icons.map((src) => (
        <img key={src} src={src} alt="" width={size} height={size} className="dark:invert" />
      ))}
    </span>
  );
}