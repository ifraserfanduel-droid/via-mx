import type { PreferredAi } from "@/lib/ai/launch";

const icons = ["/ai/openai.svg", "/ai/anthropic.svg", "/ai/xai.svg", "/ai/gemini.svg"] as const;

const providerIcon: Record<PreferredAi, (typeof icons)[number]> = {
  chatgpt: "/ai/openai.svg",
  claude: "/ai/anthropic.svg",
  grok: "/ai/xai.svg",
  gemini: "/ai/gemini.svg",
};

export function AiBrandLogos({
  size = 14,
  className = "",
  provider = null,
}: {
  size?: number;
  className?: string;
  provider?: PreferredAi | null;
}) {
  const shown = provider ? [providerIcon[provider]] : icons;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-hidden>
      {shown.map((src) => (
        <img key={src} src={src} alt="" width={size} height={size} className="dark:invert" />
      ))}
    </span>
  );
}