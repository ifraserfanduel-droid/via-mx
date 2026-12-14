import { logoLockup } from "@/components/brand/logo-lockup";
import { logoMark } from "@/components/brand/logo-mark";
import { logoStacked } from "@/components/brand/logo-stacked";

const rose = "#E54877";

type Tone = "light" | "dark" | "auto" | "map";
type Variant = "horizontal" | "stacked" | "icon";

type Artwork = {
  viewBox: string;
  transform: string;
  width?: number;
  height?: number;
  charcoal: string;
  rose: string;
};

function artSize(art: Artwork) {
  if (art.width && art.height) return { width: art.width, height: art.height };
  const [, , width, height] = art.viewBox.split(" ").map(Number);
  return { width, height };
}

function Lockup({
  art,
  height,
  tone,
  className,
}: {
  art: Artwork;
  height: number;
  tone: Tone;
  className: string;
}) {
  const size = artSize(art);
  const width = (height * size.width) / size.height;
  return (
    <span
      className={`via-mx-logo inline-flex shrink-0 items-center ${className}`.trim()}
      data-tone={tone === "auto" ? undefined : tone}
      role="img"
      aria-label="Via-MX"
    >
      <svg width={width} height={height} viewBox={art.viewBox} fill="none" aria-hidden="true">
        <g transform={art.transform}>
          <path fill="currentColor" d={art.charcoal} />
          <path fill={rose} d={art.rose} />
        </g>
      </svg>
    </span>
  );
}

export function ViaMxLogo({
  variant = "horizontal",
  tone = "auto",
  markSize,
  className = "",
}: {
  variant?: Variant;
  tone?: Tone;
  markSize?: number;
  className?: string;
}) {
  if (variant === "horizontal") {
    return <Lockup art={logoLockup} height={markSize ?? 40} tone={tone} className={className} />;
  }
  if (variant === "icon") {
    return <Lockup art={logoMark} height={markSize ?? 64} tone={tone} className={className} />;
  }
  const globe = markSize ?? 72;
  return <Lockup art={logoStacked} height={globe / logoStacked.globeShare} tone={tone} className={className} />;
}
