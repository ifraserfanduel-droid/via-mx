import { View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { logoLockup } from "@/components/brand/logo-lockup";
import { logoMark } from "@/components/brand/logo-mark";
import { logoStacked } from "@/components/brand/logo-stacked";
import { useTheme } from "@/providers/ThemeProvider";

const rose = "#E54877";

type Variant = "horizontal" | "stacked" | "icon";

type Artwork = {
  viewBox: string;
  transform: string;
  width?: number;
  height?: number;
  charcoal: string;
  rose: string;
};

function artSize(art: Artwork) {
  if (art.width && art.height) return { width: art.width, height: art.height };
  const [, , width, height] = art.viewBox.split(" ").map(Number);
  return { width, height };
}

function Lockup({ art, height, color }: { art: Artwork; height: number; color: string }) {
  const size = artSize(art);
  const width = (height * size.width) / size.height;
  return (
    <View accessibilityRole="image" accessibilityLabel="Via-MX">
      <Svg width={width} height={height} viewBox={art.viewBox} fill="none">
        <G transform={art.transform}>
          <Path fill={color} d={art.charcoal} />
          <Path fill={rose} d={art.rose} />
        </G>
      </Svg>
    </View>
  );
}

export function ViaMxLogo({
  variant = "horizontal",
  height,
}: {
  variant?: Variant;
  height?: number;
}) {
  const theme = useTheme();
  if (variant === "icon") {
    return <Lockup art={logoMark} height={height ?? 64} color={theme.text} />;
  }
  if (variant === "stacked") {
    const globe = height ?? 72;
    return <Lockup art={logoStacked} height={globe / logoStacked.globeShare} color={theme.text} />;
  }
  return <Lockup art={logoLockup} height={height ?? 40} color={theme.text} />;
}
