import {
  iconFamily,
  iconLabel,
  resolveIconKey,
  type IconName,
} from "@via-mx/shared/icons/catalog";
import { INLINE_TILE_MIN_ICON, INLINE_TILE_PAD, inlineTile, tileShapes } from "@via-mx/shared/icons/tile";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { GLYPHS } from "@/components/icons/glyphs";
import { useIconMode } from "@/components/icons/paint";
import { MONO_ICON_INK, MONO_PIN_WASH } from "@via-mx/shared/icons/mode";

export function ViaIcon({
  name,
  size = 24,
  title,
}: {
  name: IconName;
  size?: number;
  title?: string;
}) {
  const Glyph = GLYPHS[name];
  return (
    <Svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      accessibilityLabel={title ?? iconLabel(name)}
      accessible={Boolean(title)}
    >
      <Glyph />
    </Svg>
  );
}

/**
 * A category icon on its flat dot-matrix square: stepped corners, 2px border, hard shadow and the
 * family's wash colour. Grows the icon's footprint by INLINE_TILE_PAD on each side.
 */
export function IconTile({ name, size = 22, title }: { name: IconName; size?: number; title?: string }) {
  const mode = useIconMode();
  const family = mode === "mono" ? { ink: MONO_ICON_INK, wash: MONO_PIN_WASH } : iconFamily(name);
  const box = size + INLINE_TILE_PAD * 2;
  const tile = inlineTile(box);
  const { outline, shadow, dots } = tileShapes(tile);
  return (
    <View style={{ width: box, height: box }} collapsable={false}>
      <Svg viewBox={`0 0 ${box} ${box}`} width={box} height={box} style={{ position: "absolute", left: 0, top: 0 }}>
        <Path d={shadow} fill={family.ink} fillOpacity={0.35} />
        <Path d={outline} fill={family.wash} stroke={family.ink} strokeWidth={2} />
        <Path d={dots} fill={family.ink} fillOpacity={0.22} />
      </Svg>
      <View
        style={{
          position: "absolute",
          left: tile.x,
          top: tile.y,
          width: tile.size,
          height: tile.size,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <ViaIcon name={name} size={size} title={title ?? iconLabel(name)} />
      </View>
    </View>
  );
}

export function StoredIcon({
  value,
  size = 20,
  tile = size >= INLINE_TILE_MIN_ICON,
}: {
  value: string | null | undefined;
  size?: number;
  /** Defaults to on for icons of INLINE_TILE_MIN_ICON and up; pass false for controls. */
  tile?: boolean;
}) {
  const name = resolveIconKey(value);
  return tile ? (
    <IconTile name={name} size={size} />
  ) : (
    <ViaIcon name={name} size={size} title={iconLabel(name)} />
  );
}
