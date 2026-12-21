import type { ReactNode } from "react";

import { INLINE_TILE_PAD, inlineTile, tileShapes } from "@via-mx/shared/icons/tile";

import { iconFamily, type IconName } from "@/lib/icons/catalog";

/**
 * The flat dot-matrix square behind a category icon: stepped corners, 2px border, hard shadow and
 * the family's wash colour. It grows the icon's footprint by INLINE_TILE_PAD on each side.
 * Kept free of ViaIcon so icon.tsx can use it without a circular import.
 */
export function IconTileFrame({
  name,
  size,
  className,
  children,
}: {
  name: IconName;
  size: number;
  className?: string;
  children: ReactNode;
}) {
  const family = iconFamily(name);
  const box = size + INLINE_TILE_PAD * 2;
  const tile = inlineTile(box);
  const { outline, shadow, dots } = tileShapes(tile);
  return (
    <span
      className={`relative inline-block shrink-0 align-middle ${className ?? ""}`}
      style={{ width: box, height: box, color: family.ink }}
      data-icon-tile={name}
    >
      <svg viewBox={`0 0 ${box} ${box}`} width={box} height={box} className="absolute inset-0" aria-hidden>
        <path d={shadow} fill={family.ink} fillOpacity={0.35} />
        <path d={outline} fill={family.wash} stroke={family.ink} strokeWidth={2} />
        <path d={dots} fill={family.ink} fillOpacity={0.22} />
      </svg>
      <span
        className="absolute grid place-items-center"
        style={{ left: tile.x, top: tile.y, width: tile.size, height: tile.size }}
      >
        {children}
      </span>
    </span>
  );
}
