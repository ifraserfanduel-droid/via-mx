import type { CSSProperties } from "react";

import { INLINE_TILE_MIN_ICON } from "@via-mx/shared/icons/tile";

import { GLYPHS } from "@/components/icons/glyphs";
import { IconTileFrame } from "@/components/icons/icon-tile";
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

/** A category icon on its flat dot-matrix square. Use ViaIcon for controls and small inline glyphs. */
export function IconTile({
  name,
  size = 22,
  title,
  className,
}: {
  name: IconName;
  size?: number;
  title?: string;
  className?: string;
}) {
  return (
    <IconTileFrame name={name} size={size} className={className}>
      <ViaIcon name={name} size={size} title={title ?? iconLabel(name)} />
    </IconTileFrame>
  );
}

export function StoredIcon({
  value,
  size = 20,
  className,
  style,
  tile = size >= INLINE_TILE_MIN_ICON,
}: {
  value: string | null | undefined;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Defaults to on for icons of INLINE_TILE_MIN_ICON and up; pass false for controls. */
  tile?: boolean;
}) {
  const name = resolveIconKey(value);
  return (
    <span className={`inline-flex shrink-0 items-center ${className ?? ""}`} style={style}>
      {tile ? <IconTile name={name} size={size} /> : <ViaIcon name={name} size={size} title={iconLabel(name)} />}
    </span>
  );
}
