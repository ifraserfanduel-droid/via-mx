import type { CSSProperties } from "react";

import { GLYPHS } from "@/components/icons/glyphs";
import { iconLabel, resolveIconKey, type IconName } from "@/lib/icons/catalog";

export function ViaIcon({
  name,
  size = 24,
  title,
  className,
}: {
  name: IconName;
  size?: number;
  title?: string;
  className?: string;
}) {
  const Glyph = GLYPHS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : "presentation"}
      aria-hidden={title ? undefined : true}
      aria-label={title}
      data-icon={name}
    >
      {title ? <title>{title}</title> : null}
      <Glyph />
    </svg>
  );
}

export function StoredIcon({
  value,
  size = 20,
  className,
  style,
}: {
  value: string | null | undefined;
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const name = resolveIconKey(value);
  return (
    <span className={`inline-flex shrink-0 items-center ${className ?? ""}`} style={style}>
      <ViaIcon name={name} size={size} title={iconLabel(name)} />
    </span>
  );
}
