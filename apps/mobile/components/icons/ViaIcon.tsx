import { iconLabel, resolveIconKey, type IconName } from "@via-mx/shared/icons/catalog";
import Svg from "react-native-svg";

import { GLYPHS } from "@/components/icons/glyphs";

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

export function StoredIcon({
  value,
  size = 20,
}: {
  value: string | null | undefined;
  size?: number;
}) {
  const name = resolveIconKey(value);
  return <ViaIcon name={name} size={size} title={iconLabel(name)} />;
}