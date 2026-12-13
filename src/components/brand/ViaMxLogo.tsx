import { useId } from "react";

import { logoLockup } from "@/components/brand/logo-lockup";

const ribbon = "M16.17 46.89L16.89 46.96L17.62 47.00L18.34 47.04L19.06 47.05L19.78 47.04L20.50 47.01L21.21 46.96L21.93 46.90L22.63 46.80L23.34 46.69L24.04 46.56L24.73 46.40L25.42 46.22L26.11 46.02L26.79 45.79L27.46 45.54L28.13 45.27L28.79 44.97L29.43 44.64L30.07 44.30L30.70 43.93L31.32 43.53L31.93 43.12L32.53 42.68L33.12 42.22L33.69 41.73L34.25 41.22L34.79 40.69L35.33 40.14L35.85 39.57L36.35 38.98L36.84 38.37L37.31 37.74L37.78 37.09L38.22 36.42L38.65 35.74L39.07 35.03L39.47 34.31L39.86 33.57L40.23 32.81L40.59 32.04L40.93 31.25L41.27 30.45L41.58 29.63L41.89 28.80L42.18 27.95L42.46 27.08L42.73 26.20L42.98 25.31L43.23 24.40L43.46 23.47L43.68 22.54L43.90 21.59L44.10 20.62L44.29 19.64L44.48 18.65L43.82 18.45L43.43 19.38L43.04 20.28L42.63 21.16L42.22 22.03L41.81 22.87L41.39 23.70L40.96 24.50L40.54 25.29L40.10 26.06L39.67 26.81L39.23 27.54L38.79 28.26L38.35 28.95L37.90 29.63L37.46 30.29L37.01 30.94L36.56 31.57L36.11 32.18L35.66 32.77L35.20 33.35L34.75 33.91L34.30 34.46L33.84 34.99L33.39 35.51L32.93 36.02L32.47 36.51L32.02 36.99L31.56 37.46L31.09 37.91L30.63 38.35L30.16 38.78L29.70 39.21L29.22 39.62L28.75 40.02L28.27 40.41L27.78 40.79L27.29 41.16L26.79 41.52L26.29 41.87L25.78 42.21L25.26 42.55L24.73 42.87L24.19 43.18L23.64 43.49L23.08 43.78L22.51 44.06L21.93 44.34L21.34 44.60L20.73 44.85L20.11 45.08L19.48 45.31L18.84 45.52L18.18 45.71L17.51 45.89L16.83 46.06L16.13 46.21Z";
const halo = "M16.20 47.57L16.94 47.63L17.68 47.68L18.43 47.71L19.16 47.72L19.90 47.71L20.63 47.68L21.36 47.63L22.09 47.55L22.82 47.46L23.54 47.34L24.26 47.20L24.97 47.04L25.68 46.85L26.38 46.64L27.08 46.41L27.77 46.15L28.45 45.86L29.13 45.56L29.79 45.22L30.45 44.87L31.09 44.49L31.73 44.08L32.35 43.66L32.96 43.20L33.56 42.73L34.14 42.23L34.72 41.72L35.28 41.18L35.82 40.61L36.35 40.03L36.86 39.43L37.36 38.80L37.85 38.16L38.32 37.50L38.77 36.82L39.21 36.12L39.64 35.41L40.04 34.67L40.44 33.92L40.82 33.16L41.18 32.37L41.53 31.57L41.87 30.76L42.19 29.93L42.50 29.09L42.80 28.23L43.08 27.35L43.36 26.46L43.61 25.56L43.86 24.64L44.10 23.71L44.32 22.76L44.54 21.80L44.75 20.83L44.94 19.84L45.13 18.84L43.17 18.26L42.78 19.18L42.39 20.07L41.99 20.95L41.58 21.80L41.17 22.64L40.75 23.45L40.33 24.25L39.91 25.03L39.48 25.79L39.05 26.53L38.62 27.25L38.18 27.96L37.74 28.64L37.30 29.31L36.86 29.96L36.42 30.60L35.98 31.21L35.53 31.81L35.09 32.39L34.64 32.96L34.20 33.51L33.75 34.05L33.31 34.57L32.86 35.08L32.42 35.57L31.97 36.05L31.52 36.52L31.07 36.97L30.63 37.42L30.17 37.85L29.72 38.27L29.27 38.68L28.81 39.08L28.35 39.47L27.88 39.85L27.41 40.22L26.93 40.58L26.45 40.93L25.96 41.27L25.47 41.61L24.97 41.93L24.45 42.25L23.93 42.55L23.40 42.85L22.86 43.14L22.31 43.42L21.75 43.68L21.17 43.94L20.58 44.18L19.98 44.42L19.37 44.64L18.74 44.84L18.10 45.04L17.45 45.22L16.78 45.38L16.10 45.53Z";
const star = "M44.15 13.35L45.15 17.55L49.35 18.55L45.15 19.55L44.15 23.75L43.15 19.55L38.95 18.55L43.15 17.55Z";

const rose = "#E54877";

type Tone = "light" | "dark" | "auto" | "map";
type Variant = "horizontal" | "stacked" | "icon";

export function ViaMxMark({ size = 32, className }: { size?: number; className?: string }) {
  const maskId = `via${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      overflow="visible"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="#fff" />
          <path d={halo} fill="#000" />
        </mask>
      </defs>
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="2.15"
        strokeLinecap="round"
        strokeLinejoin="round"
        mask={`url(#${maskId})`}
      >
        <circle cx="32" cy="32" r="18" />
        <path d="M32 14A9.5 18 0 0 1 32 50" />
        <path d="M32 14A9.5 18 0 0 0 32 50" />
        <path d="M14.45 32H49.55" strokeLinecap="butt" />
        <path d="M16.85 25.15Q32 21.05 47.15 25.15" />
        <path d="M16.85 38.85Q32 42.95 47.15 38.85" />
      </g>
      <path d={ribbon} fill={rose} />
      <circle cx="16.15" cy="46.55" r="1.9" fill={rose} />
      <path d={star} fill={rose} />
    </svg>
  );
}

function ViaMxWord({ height }: { height: number }) {
  const width = (height * 107.2) / 24.8;
  return (
    <svg width={width} height={height} viewBox="-1.4 -1.4 107.2 24.8" fill="none" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.15" strokeLinecap="square" strokeLinejoin="miter" strokeMiterlimit={2.2}>
        <path d="M0.8 0.9 L8.1 21.1 L15.4 0.9" />
        <path d="M22.7 0.9 V21.1" />
        <path d="M29.6 21.1 L36.75 0.9 L43.9 21.1" />
        <path d="M32.2 12.85 H41.3" strokeLinecap="butt" />
        <path d="M50.4 10.9 H58.2" strokeLinecap="butt" />
        <path d="M65.4 21.1 V0.9 L74 14.2 L82.6 0.9 V21.1" />
        <path d="M89.8 0.9 L103.2 21.1" />
        <path d="M103.2 0.9 L89.8 21.1" />
      </g>
    </svg>
  );
}

const sizes = {
  horizontal: { mark: 24, word: 16, gap: 7 },
  stacked: { mark: 72, word: 20, gap: 4 },
  icon: { mark: 32, word: 0, gap: 0 },
} as const;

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
    const height = markSize ?? 40;
    const width = (height * 4040) / 1236;
    return (
      <span
        className={`via-mx-logo inline-flex shrink-0 items-center ${className}`.trim()}
        data-tone={tone === "auto" ? undefined : tone}
        role="img"
        aria-label="Via-MX"
      >
        <svg width={width} height={height} viewBox={logoLockup.viewBox} fill="none" aria-hidden="true">
          <g transform={logoLockup.transform}>
            <path fill="currentColor" d={logoLockup.charcoal} />
            <path fill={rose} d={logoLockup.rose} />
          </g>
        </svg>
      </span>
    );
  }

  const preset = sizes[variant];
  const mark = markSize ?? preset.mark;
  const scale = mark / preset.mark;
  const word = preset.word * (markSize ? scale : 1);
  const gap = preset.gap * (markSize ? scale : 1);
  const layout =
    variant === "stacked"
      ? "inline-flex flex-col items-center"
      : "inline-flex items-center";
  return (
    <span
      className={`via-mx-logo shrink-0 ${layout} ${className}`.trim()}
      data-tone={tone === "auto" ? undefined : tone}
      style={{ gap }}
      role="img"
      aria-label="Via-MX"
    >
      <ViaMxMark size={mark} />
      {variant === "icon" ? null : <ViaMxWord height={word} />}
    </span>
  );
}
