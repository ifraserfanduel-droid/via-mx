import { iconFamily, iconLabel, resolveIconKey } from "@via-mx/shared/icons/catalog";
import { presentSlices, type WeightedSlice } from "@via-mx/shared/icons/present";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { pinProps } from "@via-mx/shared/places/pin-view";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { StyleSheet, Text, View } from "react-native";
import {
  CLUSTER_TILE,
  MAX_PIN_SECTIONS,
  PIN_TILE,
  splitLayout,
  tileOutlinePath,
  tileShapes,
  type TileGeometry,
} from "@via-mx/shared/icons/tile";
import Svg, { ClipPath, Defs, G, Path, Rect } from "react-native-svg";

import { GLYPHS } from "@/components/icons/glyphs";
import { IconPaintOverrides, useIconMode, useMonoFamily } from "@/components/icons/paint";
import { useTheme } from "@/providers/ThemeProvider";
import type { IconName } from "@via-mx/shared/icons/catalog";

const BOX = 56;
const BRAND_PINK = "#E54877";
/** Split pins use one neutral border because each section has its own family colour. */
const SPLIT_INK = "#263021";
export const NEW_BLUE = "#1F6FEB";

const TRIP_PURPLE = "#7C3AED";

/** Coloured outline that marks a trip stop or a newly added place. */
function MarkRing({ tile, color }: { tile: TileGeometry; color: string }) {
  return (
    <Path
      d={tileOutlinePath(tile.x - 3, tile.y - 3, tile.size + 6, tile.cut + 1)}
      fill="none"
      stroke={color}
      strokeWidth={4}
    />
  );
}

/** The flat dot-matrix square behind a pin icon: hard shadow, border, texture, selection ring. */
function TileArt({ tile, fill, ink, selected }: { tile: TileGeometry; fill: string; ink: string; selected: boolean }) {
  const { outline, shadow, dots } = tileShapes(tile);
  return (
    <>
      <Path d={shadow} fill={ink} fillOpacity={0.35} />
      <Path d={outline} fill={fill} stroke={ink} strokeWidth={2} />
      <Path d={dots} fill={ink} fillOpacity={0.22} />
      {selected ? (
        <Path
          d={tileOutlinePath(tile.x - 3, tile.y - 3, tile.size + 6, tile.cut + 1)}
          fill="none"
          stroke={BRAND_PINK}
          strokeWidth={2.5}
        />
      ) : null}
    </>
  );
}

function usePinFamily() {
  const mode = useIconMode();
  const mono = useMonoFamily();
  return (icon: ReturnType<typeof resolveIconKey>) => (mode === "mono" ? mono : iconFamily(icon));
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

function SingleDisc({
  icon,
  size,
  selected,
  mark,
}: {
  icon: ReturnType<typeof resolveIconKey>;
  size: number;
  selected: boolean;
  mark: string | null;
}) {
  const family = usePinFamily()(icon);
  const scale = size / BOX;
  const glyphSize = Math.round(26 * scale);
  return (
    <View style={{ width: size, height: size }} collapsable={false}>
      <Svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size}>
        <TileArt tile={PIN_TILE} fill={family.wash} ink={family.ink} selected={selected} />
        {mark && !selected ? <MarkRing tile={PIN_TILE} color={mark} /> : null}
        <GlyphInDisc name={icon} size={glyphSize} cx={28} cy={28} />
      </Svg>
    </View>
  );
}

function SplitDisc({
  slices,
  size,
  selected,
  mark,
}: {
  slices: WeightedSlice[];
  size: number;
  selected: boolean;
  mark: string | null;
}) {
  const count = Math.min(slices.length, MAX_PIN_SECTIONS);
  const ordered = [...slices].sort((a, b) => b.weight - a.weight).slice(0, count);
  const { sections, dividers } = splitLayout(ordered.map((slice) => slice.weight));
  const mono = useMonoFamily();
  const splitInk = useIconMode() === "mono" ? mono.ink : SPLIT_INK;
  const familyOf = usePinFamily();
  const families = ordered.map((slice) => familyOf(resolveIconKey(slice.key)));
  const scale = size / BOX;
  const tile = tileShapes(PIN_TILE);

  return (
    <View style={{ width: size, height: size }} collapsable={false}>
      <Svg viewBox={`0 0 ${BOX} ${BOX}`} width={size} height={size}>
        <Defs>
          <ClipPath id="pin-tile-clip">
            <Path d={tile.outline} />
          </ClipPath>
        </Defs>
        <Path d={tile.shadow} fill={splitInk} fillOpacity={0.35} />
        <G clipPath="url(#pin-tile-clip)">
          {ordered.map((slice, index) => (
            <Rect
              key={slice.key}
              x={sections[index].x}
              y={sections[index].y}
              width={sections[index].width}
              height={sections[index].height}
              fill={families[index].wash}
            />
          ))}
          <Path d={dividers} stroke={splitInk} strokeWidth={2} fill="none" />
          <Path d={tile.dots} fill={splitInk} fillOpacity={0.22} />
        </G>
        <Path d={tile.outline} fill="none" stroke={splitInk} strokeWidth={2} />
        {selected ? (
          <Path
            d={tileOutlinePath(PIN_TILE.x - 3, PIN_TILE.y - 3, PIN_TILE.size + 6, PIN_TILE.cut + 1)}
            fill="none"
            stroke={BRAND_PINK}
            strokeWidth={2.5}
          />
        ) : null}
        {mark && !selected ? <MarkRing tile={PIN_TILE} color={mark} /> : null}
        {ordered.map((slice, index) => (
          <GlyphInDisc
            key={`${slice.key}-icon`}
            name={resolveIconKey(slice.key)}
            size={Math.max(11, Math.round(sections[index].icon * scale))}
            cx={sections[index].cx}
            cy={sections[index].cy}
          />
        ))}
      </Svg>
    </View>
  );
}

/** Marks something added since you last looked. */
export function NewTag({ label = "New" }: { label?: string }) {
  return (
    <View style={[styles.tag, { backgroundColor: NEW_BLUE }]} collapsable={false}>
      <Text style={styles.tagText}>{label}</Text>
    </View>
  );
}

export function ClusterBubble({
  count,
  icon,
  selected = false,
  newCount = 0,
}: {
  count: number;
  /** The icon every place in the group shares. Without one, the count is the mark. */
  icon?: string | null;
  selected?: boolean;
  /** How many of the places have not been opened yet. */
  newCount?: number;
}) {
  const theme = useTheme();
  const mode = useIconMode();
  const name = resolveIconKey(icon);
  const family = usePinFamily()(name);
  const size = 48;
  return (
    <View style={styles.pinWrap} collapsable={false} accessibilityLabel={`${count} places${newCount > 0 ? `, ${newCount} new` : ""}`}>
      {newCount > 0 ? <NewTag label={`${newCount} new`} /> : null}
      <View style={{ width: size, height: size }} collapsable={false}>
      <Svg viewBox="0 0 48 48" width={size} height={size}>
        <TileArt tile={CLUSTER_TILE} fill={family.wash} ink={family.ink} selected={selected} />
        {newCount > 0 && !selected ? <MarkRing tile={CLUSTER_TILE} color={NEW_BLUE} /> : null}
        {icon ? <GlyphInDisc name={name} size={16} cx={23} cy={23} /> : null}
      </Svg>
      {icon ? (
        <View style={[styles.clusterCount, { backgroundColor: family.ink }]}>
          <Text style={[styles.clusterCountText, { color: mode === "mono" ? theme.bg : "#fff" }]}>{count}</Text>
        </View>
      ) : (
        <View style={styles.clusterTotal}>
          <Text style={[styles.clusterTotalText, { color: family.ink }]}>{count}</Text>
        </View>
      )}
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
  isNew = false,
  tripStop = null,
}: {
  isNew?: boolean;
  /** Position on the trip itinerary, counted across days. */
  tripStop?: number | null;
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
  const theme = useTheme();
  const mark = tripStop ? TRIP_PURPLE : isNew ? NEW_BLUE : null;

  return (
    <View
      style={[styles.pinWrap, mark ? styles.pinMarked : null, focus ? styles.pinFocused : null]}
      collapsable={false}
      accessibilityLabel={pinAccessibleName(place.name, shown, { visited, selected: focus, order: order?.n }) + (tripStop ? `, trip stop ${tripStop}` : "") + (isNew ? ", new" : "")}
    >
      {label ? (
        <View style={[styles.nameLabel, { backgroundColor: theme.text }]}>
          <Text style={[styles.nameLabelText, { color: theme.bg }]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ) : null}
      {(tripStop || isNew) && !focus ? (
        <View style={styles.tags} collapsable={false}>
          {tripStop ? (
            <View style={[styles.tag, { backgroundColor: TRIP_PURPLE }]}>
              <Text style={styles.tagText}>Trip stop {tripStop}</Text>
            </View>
          ) : null}
          {isNew ? <NewTag /> : null}
        </View>
      ) : null}
      {/* Badges are placed against the icon, not against the wider name label. */}
      <View collapsable={false}>
        {shown.length >= 2 ? (
          <SplitDisc slices={shown} size={size} selected={focus} mark={mark} />
        ) : (
          <SingleDisc icon={resolveIconKey(shown[0]?.key)} size={size} selected={focus} mark={mark} />
        )}
        {order ? (
          <View style={[styles.orderBadge, { backgroundColor: order.color }]}>
            <Text style={styles.orderBadgeText}>{order.n}</Text>
          </View>
        ) : null}
        {visited ? (
          <View style={[styles.visitedBadge, { backgroundColor: theme.accent }]} collapsable={false}>
            <Svg width={10} height={10} viewBox="0 0 24 24">
              <IconPaintOverrides overrides={{ outline: theme.accentInk, green: theme.accentInk, ink: theme.accentInk }}>
                <GlyphInDisc name="check" size={10} cx={12} cy={12} />
              </IconPaintOverrides>
            </Svg>
          </View>
        ) : null}
      </View>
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
  pinMarked: {
    paddingHorizontal: 4,
  },
  tags: {
    flexDirection: "row",
    gap: 2,
    marginBottom: 1,
  },
  tag: {
    borderRadius: 2,
    paddingHorizontal: 5,
  },
  tagText: {
    color: "#fff",
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
  },
  pinFocused: {
    transform: [{ scale: 1.1 }],
  },
  nameLabel: {
    marginBottom: 4,
    borderRadius: 2,
    paddingHorizontal: 8,
    paddingVertical: 2,
    maxWidth: 200,
  },
  nameLabelText: {
    fontSize: 11,
    fontFamily: "PixelifySans_600SemiBold",
  },
  orderBadge: {
    position: "absolute",
    bottom: -2,
    left: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  orderBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontFamily: "PixelifySans_600SemiBold",
  },
  visitedBadge: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  clusterCount: {
    position: "absolute",
    top: 0,
    right: 0,
    minWidth: 20,
    height: 20,
    borderRadius: 2,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  clusterTotal: { position: "absolute", left: 0, top: 0, width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  clusterTotalText: { fontWeight: "700", fontSize: 18 },
  clusterCountText: {
    fontSize: 11,
    fontWeight: "700",
  },
});