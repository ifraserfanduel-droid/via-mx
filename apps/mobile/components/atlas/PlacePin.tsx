import { iconFamily, iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";
import { presentSlices, type WeightedSlice } from "@via-mx/shared/icons/present";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { pinProps } from "@via-mx/shared/places/pin-view";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path } from "react-native-svg";

import { GLYPHS } from "@/components/icons/glyphs";
import { useIconMode } from "@/components/icons/paint";
import type { IconName } from "@via-mx/shared/icons/catalog";
import { MONO_ICON_INK, MONO_PIN_WASH } from "@via-mx/shared/icons/mode";

const BOX = 56;
const BRAND_PINK = "#E54877";

function pinFamily(icon: ReturnType<typeof resolveIconKey>, mode: ReturnType<typeof useIconMode>) {
  if (mode === "mono") return { ink: MONO_ICON_INK, wash: MONO_PIN_WASH };
  return iconFamily(icon);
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

/** Glyph inside the pin disc Svg so Android map marker snapshots include the artwork. */
function GlyphInDisc({ name, size, cx, cy }: { name: IconName; size: number; cx: number; cy: number }) {
  const Glyph = GLYPHS[name];
  const scale = size / 24;
  const tx = cx - (24 * scale) / 2;
  const ty = cy - (24 * scale) / 2;
  return (
    <G transform={`translate(${tx}, ${ty}) scale(${scale})`}>
      <Glyph />
    </G>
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

function SingleDisc({
  icon,
  size,
  selected,
}: {
  icon: ReturnType<typeof resolveIconKey>;
  size: number;
  selected: boolean;
}) {
  const family = pinFamily(icon, useIconMode());
  const scale = size / BOX;
  const glyphSize = Math.round(26 * scale);
  return (
    <View style={{ width: size, height: size }} collapsable={false}>
      <Svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size}>
        <Circle cx="28" cy="28" r="23" fill={family.wash} />
        <Circle cx="28" cy="28" r="23" fill="none" stroke="#fff" strokeWidth="3" />
        {selected ? <Circle cx="28" cy="28" r="26" fill="none" stroke={BRAND_PINK} strokeWidth="2.5" /> : null}
        <GlyphInDisc name={icon} size={glyphSize} cx={28} cy={28} />
      </Svg>
    </View>
  );
}

function SplitDisc({
  slices,
  size,
  selected,
}: {
  slices: WeightedSlice[];
  size: number;
  selected: boolean;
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
  const mode = useIconMode();

  return (
    <View style={{ width: size, height: size }} collapsable={false}>
      <Svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size}>
        <Circle cx="28" cy="28" r="23" fill="#fff" />
        {wedges.map((wedge) => (
          <Path key={wedge.slice.key} d={wedgePath(28, 28, radius, wedge.start, wedge.end)} fill={mode === "mono" ? MONO_PIN_WASH : wedge.family.wash} />
        ))}
        {wedges.map((wedge) => {
          const x = 28 + Math.cos(wedge.start) * radius;
          const y = 28 + Math.sin(wedge.start) * radius;
          return <Line key={`${wedge.slice.key}-edge`} x1="28" y1="28" x2={x} y2={y} stroke="#fff" strokeWidth="2.4" />;
        })}
        <Circle cx="28" cy="28" r="23" fill="none" stroke="#fff" strokeWidth="3" />
        {selected ? <Circle cx="28" cy="28" r="26" fill="none" stroke={BRAND_PINK} strokeWidth="2.5" /> : null}
        {wedges.map((wedge) => {
          const mid = wedge.start + wedge.sweep / 2;
          const distance = radius * (wedge.sweep < 1.35 ? 0.62 : 0.54);
          const iconSize = Math.round((wedge.sweep < 1.35 ? 13 : wedge.sweep < 2.4 ? 16 : 22) * scale);
          const name = resolveIconKey(wedge.slice.key);
          const cx = 28 + Math.cos(mid) * distance;
          const cy = 28 + Math.sin(mid) * distance;
          return <GlyphInDisc key={`${wedge.slice.key}-icon`} name={name} size={Math.max(11, iconSize)} cx={cx} cy={cy} />;
        })}
      </Svg>
    </View>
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
  const family = pinFamily(name, useIconMode());
  const size = 48;
  return (
    <View style={{ width: size, height: size }} collapsable={false} accessibilityLabel={`${count} places`}>
      <Svg viewBox="0 0 48 48" width={size} height={size}>
        <Circle cx="24" cy="24" r="18" fill={family.wash} />
        <Circle cx="24" cy="24" r="18" fill="none" stroke="#fff" strokeWidth="3" />
        {selected ? <Circle cx="24" cy="24" r="21" fill="none" stroke={BRAND_PINK} strokeWidth="2.5" /> : null}
        <GlyphInDisc name={name} size={16} cx={24} cy={24} />
      </Svg>
      <View style={[styles.clusterCount, { backgroundColor: family.ink }]}>
        <Text style={styles.clusterCountText}>{count}</Text>
      </View>
    </View>
  );
}

export function PlacePin({
  place,
  list,
  mapContext,
  selected,
  visited = false,
  label,
  order = null,
  size = 44,
}: {
  place: PlaceRecord;
  list?: ListRecord | null;
  mapContext?: { countryCode: string | null };
  selected?: boolean;
  visited?: boolean;
  label?: string | null;
  order?: { n: number; color: string } | null;
  size?: number;
}) {
  const countryCode = mapContext?.countryCode ?? null;
  const { slices } = pinProps(place, list ?? null, countryCode);
  const shown = presentSlices(slices);
  const focus = Boolean(selected);

  return (
    <View
      style={[styles.pinWrap, focus ? styles.pinFocused : null]}
      collapsable={false}
      accessibilityLabel={pinAccessibleName(place.name, shown, { visited, selected: focus, order: order?.n })}
    >
      {label ? (
        <View style={styles.nameLabel}>
          <Text style={styles.nameLabelText}>{label}</Text>
        </View>
      ) : null}
      {shown.length >= 2 ? (
        <SplitDisc slices={shown} size={size} selected={focus} />
      ) : (
        <SingleDisc icon={resolveIconKey(shown[0]?.key)} size={size} selected={focus} />
      )}
      {order ? (
        <View style={[styles.orderBadge, { backgroundColor: order.color }]}>
          <Text style={styles.orderBadgeText}>{order.n}</Text>
        </View>
      ) : null}
      {visited ? (
        <View style={styles.visitedBadge} collapsable={false}>
          <Svg width={10} height={10} viewBox="0 0 24 24">
            <GlyphInDisc name="check" size={10} cx={12} cy={12} />
          </Svg>
        </View>
      ) : null}
    </View>
  );
}

export function placePinForMap(
  place: PlaceRecord,
  snapshot: { lists: ListRecord[]; map: { countryCode?: string | null; centerLat?: number | null; centerLng?: number | null } },
) {
  const list = snapshot.lists.find((item) => item.id === place.listId) ?? null;
  const ctx = mapEmojiContext(snapshot.map);
  return pinProps(place, list, ctx.countryCode);
}

const styles = StyleSheet.create({
  pinWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  pinFocused: {
    transform: [{ scale: 1.1 }],
  },
  nameLabel: {
    position: "absolute",
    bottom: "100%",
    marginBottom: 4,
    backgroundColor: "#0F172A",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: 200,
  },
  nameLabelText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "SourceSans3_600SemiBold",
  },
  orderBadge: {
    position: "absolute",
    bottom: -2,
    left: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  orderBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "SourceSans3_600SemiBold",
  },
  visitedBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: MONO_ICON_INK,
    alignItems: "center",
    justifyContent: "center",
  },
  clusterCount: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  clusterCountText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: "SourceSans3_600SemiBold",
  },
});