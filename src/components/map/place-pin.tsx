import { ViaIcon } from "@/components/icons/icon";
import { iconFamily, iconLabel, resolveIconKey, type IconName } from "@/lib/icons/catalog";
import { presentSlices, type WeightedSlice } from "@/lib/icons/present";

const BOX = 56;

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
        <span data-pin-info className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold text-white shadow">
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
          className="absolute -bottom-0.5 -left-0.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold text-white shadow"
          style={{ background: order.color }}
          data-stop-order={order.n}
          aria-hidden
        >
          {order.n}
        </span>
      ) : null}
      {visited ? (
        <span
          className="absolute -right-0.5 -top-0.5 grid h-4 w-4 place-items-center rounded-full shadow"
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
    <span className={`relative block h-full w-full drop-shadow-[0_2px_3px_rgba(15,23,42,0.35)] ${pulse ? "pin-pulse" : ""}`} data-pin-art="single">
      <svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size} aria-hidden>
        <circle className="pin-wash" cx="28" cy="28" r="23" fill={family.wash} />
        <circle cx="28" cy="28" r="23" fill="none" stroke="#fff" strokeWidth="3" />
        {selected ? <circle cx="28" cy="28" r="26" fill="none" stroke="#E54877" strokeWidth="2.5" /> : null}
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
  const total = slices.reduce((sum, slice) => sum + slice.weight, 0) || 1;
  const radius = 23;
  const wedges = slices.reduce<
    { slice: WeightedSlice; start: number; end: number; sweep: number; family: ReturnType<typeof iconFamily> }[]
  >((drawn, slice) => {
    const sweep = (slice.weight / total) * Math.PI * 2;
    const start = drawn.length === 0 ? -Math.PI / 2 : drawn[drawn.length - 1].end;
    const end = start + sweep;
    const family = iconFamily(resolveIconKey(slice.key));
    drawn.push({ slice, start, end, sweep, family });
    return drawn;
  }, []);
  const scale = size / BOX;
  return (
    <span className={`relative block h-full w-full drop-shadow-[0_2px_3px_rgba(15,23,42,0.35)] ${pulse ? "pin-pulse" : ""}`} data-pin-art="pie">
      <svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size} aria-hidden>
        <circle cx="28" cy="28" r="23" fill="#fff" />
        {wedges.map((wedge) => (
          <path className="pin-wash" key={wedge.slice.key} d={wedgePath(28, 28, radius, wedge.start, wedge.end)} fill={wedge.family.wash} />
        ))}
        {wedges.map((wedge) => {
          const x = 28 + Math.cos(wedge.start) * radius;
          const y = 28 + Math.sin(wedge.start) * radius;
          return <line key={`${wedge.slice.key}-edge`} x1="28" y1="28" x2={x} y2={y} stroke="#fff" strokeWidth="2.4" />;
        })}
        <circle cx="28" cy="28" r="23" fill="none" stroke="#fff" strokeWidth="3" />
        {selected ? <circle cx="28" cy="28" r="26" fill="none" stroke="#E54877" strokeWidth="2.5" /> : null}
      </svg>
      {wedges.map((wedge) => {
        const mid = wedge.start + wedge.sweep / 2;
        const distance = radius * (wedge.sweep < 1.35 ? 0.62 : 0.54);
        const x = ((28 + Math.cos(mid) * distance) / BOX) * 100;
        const y = ((28 + Math.sin(mid) * distance) / BOX) * 100;
        const iconSize = Math.round((wedge.sweep < 1.35 ? 13 : wedge.sweep < 2.4 ? 16 : 22) * scale);
        const name = resolveIconKey(wedge.slice.key);
        const label = iconLabel(name);
        return (
          <span
            key={`${wedge.slice.key}-icon`}
            className="pin-ink absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center"
            style={{ left: `${x}%`, top: `${y}%`, color: wedge.family.ink }}
            title={label}
          >
            <ViaIcon name={name} size={Math.max(11, iconSize)} title={label} />
          </span>
        );
      })}
    </span>
  );
}

function wedgePath(cx: number, cy: number, radius: number, start: number, end: number): string {
  const large = end - start > Math.PI ? 1 : 0;
  const x0 = cx + Math.cos(start) * radius;
  const y0 = cy + Math.sin(start) * radius;
  const x1 = cx + Math.cos(end) * radius;
  const y1 = cy + Math.sin(end) * radius;
  return `M ${cx} ${cy} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${radius} ${radius} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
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
      <svg viewBox="0 0 48 48" width="48" height="48" aria-hidden className="drop-shadow-[0_2px_3px_rgba(15,23,42,0.35)]">
        <circle className="pin-wash" cx="24" cy="24" r="18" fill={family.wash} />
        <circle cx="24" cy="24" r="18" fill="none" stroke="#fff" strokeWidth="3" />
        {selected ? <circle cx="24" cy="24" r="21" fill="none" stroke="#E54877" strokeWidth="2.5" /> : null}
      </svg>
      <span className="pin-ink absolute inset-0 grid place-items-center" style={{ color: family.ink }}>
        <ViaIcon name={name} size={16} />
      </span>
      <span
        className="pin-count absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold text-white"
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
      className="grid h-7 min-w-7 place-items-center rounded-full bg-ink px-1 text-[11px] font-semibold text-white shadow"
      style={{ color: "#fff" }}
      data-icon-mode="mono"
    >
      {glyph ? <ViaIcon name={glyph} size={15} /> : label}
    </span>
  );
}
