import {
  CLUSTER_TILE,
  MAX_PIN_SECTIONS,
  PIN_TILE,
  splitLayout,
  tileOutlinePath,
  tileShapes,
  type TileGeometry,
} from "@via-mx/shared/icons/tile";

import { ViaIcon } from "@/components/icons/icon";
import { iconFamily, iconLabel, resolveIconKey, type IconName } from "@/lib/icons/catalog";
import { presentSlices, type WeightedSlice } from "@/lib/icons/present";

const BOX = 56;
const BRAND_PINK = "#E54877";
/** Split pins use one neutral border because each section has its own family colour. */
const SPLIT_INK = "#263021";

/** The flat dot-matrix square behind a pin icon: hard shadow, border, texture, selection ring. */
function TileArt({ tile, fill, ink, selected }: { tile: TileGeometry; fill: string; ink: string; selected: boolean }) {
  const { outline, shadow, dots } = tileShapes(tile);
  return (
    <>
      <path className="pin-mark" d={shadow} fill={ink} fillOpacity={0.35} />
      <path className="pin-wash pin-edge" d={outline} fill={fill} stroke={ink} strokeWidth={2} />
      <path className="pin-mark" d={dots} fill={ink} fillOpacity={0.22} />
      {selected ? (
        <path
          d={tileOutlinePath(tile.x - 3, tile.y - 3, tile.size + 6, tile.cut + 1)}
          fill="none"
          stroke={BRAND_PINK}
          strokeWidth={2.5}
        />
      ) : null}
    </>
  );
}

export function pinAccessibleName(
  name: string | null | undefined,
  slices: readonly WeightedSlice[],
  state: { visited?: boolean; selected?: boolean; order?: number | null },
): string {
  const shown = presentSlices(slices);
  const mix = shown.map((slice) => iconLabel(resolveIconKey(slice.key))).filter(Boolean);
  const parts = [name?.trim() || "Place"];
  if (mix.length > 0) parts.push(mix.join(" and "));
  if (state.visited) parts.push("visited");
  if (state.selected) parts.push("selected");
  if (state.order) parts.push(`stop ${state.order}`);
  return parts.join(", ");
}

export function PlacePin({
  slices,
  visited = false,
  selected = false,
  pulse = false,
  label,
  name,
  size = BOX,
  recipe,
  order = null,
}: {
  slices: readonly WeightedSlice[];
  visited?: boolean;
  selected?: boolean;
  pulse?: boolean;
  label?: string | null;
  name?: string | null;
  size?: number;
  recipe?: string;
  order?: { n: number; color: string } | null;
}) {
  const shown = presentSlices(slices);
  const focus = selected || pulse;
  const accessible = pinAccessibleName(name, shown, { visited, selected: focus, order: order?.n });
  return (
    <span
      className={`relative block ${focus ? "z-10 scale-110" : ""}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={accessible}
      data-pin-focused={pulse ? "true" : undefined}
      data-pin-recipe={recipe || undefined}
      data-pin-visited={visited ? "true" : "false"}
      data-pin-selected={selected ? "true" : "false"}
    >
      {label ? (
        <span data-pin-info className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-[2px] bg-ink px-2 py-0.5 text-[11px] font-semibold text-paper shadow">
          {label}
        </span>
      ) : null}
      {shown.length >= 2 ? (
        <SplitDisc slices={shown} size={size} selected={focus} pulse={pulse} />
      ) : (
        <SingleDisc icon={resolveIconKey(shown[0]?.key)} size={size} selected={focus} pulse={pulse} />
      )}
      {order ? (
        <span
          className="absolute -bottom-0.5 -left-0.5 grid h-5 min-w-5 place-items-center rounded-[2px] px-1 text-[11px] font-semibold text-white shadow"
          style={{ background: order.color }}
          data-stop-order={order.n}
          aria-hidden
        >
          {order.n}
        </span>
      ) : null}
      {visited ? (
        <span
          className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-[2px] shadow"
          style={{ background: "#1F4E8C", color: "#fff" }}
          data-icon-mode="mono"
          aria-hidden
        >
          <ViaIcon name="check" size={10} />
        </span>
      ) : null}
    </span>
  );
}

function SingleDisc({
  icon,
  size,
  selected,
  pulse,
}: {
  icon: IconName;
  size: number;
  selected: boolean;
  pulse?: boolean;
}) {
  const family = iconFamily(icon);
  const scale = size / BOX;
  return (
    <span className={`relative block h-full w-full ${pulse ? "pin-pulse" : ""}`} data-pin-art="single">
      <svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size} aria-hidden>
        <TileArt tile={PIN_TILE} fill={family.wash} ink={family.ink} selected={selected} />
      </svg>
      <span className="pin-ink absolute inset-0 grid place-items-center" style={{ color: family.ink }} title={iconLabel(icon)}>
        <ViaIcon name={icon} size={Math.round(26 * scale)} title={iconLabel(icon)} />
      </span>
    </span>
  );
}

function SplitDisc({
  slices,
  size,
  selected,
  pulse,
}: {
  slices: WeightedSlice[];
  size: number;
  selected: boolean;
  pulse?: boolean;
}) {
  const count = Math.min(slices.length, MAX_PIN_SECTIONS);
  const ordered = [...slices].sort((a, b) => b.weight - a.weight).slice(0, count);
  const { sections, dividers } = splitLayout(ordered.map((slice) => slice.weight));
  const families = ordered.map((slice) => iconFamily(resolveIconKey(slice.key)));
  const scale = size / BOX;
  const tile = tileShapes(PIN_TILE);
  return (
    <span className={`relative block h-full w-full ${pulse ? "pin-pulse" : ""}`} data-pin-art="split">
      <svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size} aria-hidden>
        <defs>
          <clipPath id="pin-tile-clip">
            <path d={tile.outline} />
          </clipPath>
        </defs>
        <path className="pin-mark" d={tile.shadow} fill={SPLIT_INK} fillOpacity={0.35} />
        <g clipPath="url(#pin-tile-clip)">
          {ordered.map((slice, index) => (
            <rect
              className="pin-wash"
              key={slice.key}
              x={sections[index].x}
              y={sections[index].y}
              width={sections[index].width}
              height={sections[index].height}
              fill={families[index].wash}
            />
          ))}
          <path className="pin-edge" d={dividers} stroke={SPLIT_INK} strokeWidth={2} fill="none" />
          <path className="pin-mark" d={tile.dots} fill={SPLIT_INK} fillOpacity={0.22} />
        </g>
        <path className="pin-edge" d={tile.outline} fill="none" stroke={SPLIT_INK} strokeWidth={2} />
        {selected ? (
          <path
            d={tileOutlinePath(PIN_TILE.x - 3, PIN_TILE.y - 3, PIN_TILE.size + 6, PIN_TILE.cut + 1)}
            fill="none"
            stroke={BRAND_PINK}
            strokeWidth={2.5}
          />
        ) : null}
      </svg>
      {ordered.map((slice, index) => {
        const section = sections[index];
        const name = resolveIconKey(slice.key);
        const label = iconLabel(name);
        return (
          <span
            key={`${slice.key}-icon`}
            className="pin-ink absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center"
            style={{ left: `${(section.cx / BOX) * 100}%`, top: `${(section.cy / BOX) * 100}%`, color: families[index].ink }}
            title={label}
          >
            <ViaIcon name={name} size={Math.max(11, Math.round(section.icon * scale))} title={label} />
          </span>
        );
      })}
    </span>
  );
}

export function ClusterBubble({
  count,
  icon,
  selected = false,
}: {
  count: number;
  icon?: string | null;
  selected?: boolean;
}) {
  const name = resolveIconKey(icon);
  const family = iconFamily(name);
  return (
    <span
      className="relative grid h-12 w-12 place-items-center"
      role="img"
      aria-label={`${count} places`}
      data-pin-cluster={count}
    >
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden>
        <TileArt tile={CLUSTER_TILE} fill={family.wash} ink={family.ink} selected={selected} />
      </svg>
      <span className="pin-ink absolute grid place-items-center" style={{ color: family.ink, left: 5, top: 5, width: 36, height: 36 }}>
        <ViaIcon name={name} size={16} />
      </span>
      <span
        className="pin-count absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-[2px] px-1 text-[10px] font-bold text-white"
        style={{ background: family.ink }}
      >
        {count}
      </span>
    </span>
  );
}

export function RouteStopMark({ label, glyph }: { label: string; glyph?: IconName | null }) {
  return (
    <span
      className="grid h-7 min-w-7 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-paper shadow"
      style={{ color: "#fff" }}
      data-icon-mode="mono"
    >
      {glyph ? <ViaIcon name={glyph} size={15} /> : label}
    </span>
  );
}
