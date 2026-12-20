import { PREFERRED_AIS, type PreferredAi } from "@via-mx/shared/ai/launch";
import { View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

/** Same paths as `public/ai/*.svg`; white fill matches web `.map-float-ask img` invert. */
const PATHS: Record<PreferredAi, string> = {
  chatgpt:
    "M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646zM2.34 7.896a4.485 4.485 0 0 1 2.366-1.973V11.6a.766.766 0 0 0 .388.676l5.815 3.355-2.02 1.168a.076.076 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855-5.833-3.387L15.119 7.2a.076.076 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667zm2.01-3.023-.141-.085-4.774-2.758a.776.776 0 0 0-.785 0L9.409 9.23V6.897a.066.066 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08-4.778 2.758a.795.795 0 0 0-.393.681zm1.097 2.378 2.603-1.502 2.607 1.503v3.003l-2.597 1.493-2.61-1.493z",
  claude: "M17.304 3.54h3.39L17.04 20.46h-3.389L5.304 3.54h3.39l3.9 10.5 3.9-10.5h.81zm-7.706 0h3.39L4.014 20.46H.624L9.598 3.54z",
  grok: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  gemini:
    "M11.5 2.75l1.45 4.45h4.75l-3.85 2.8 1.45 4.45L11.5 11.65 8.1 14.45l1.45-4.45-3.85-2.8h4.75L11.5 2.75zm0 7.15l.95 2.9h3.1l-2.5 1.85.95 2.9-2.5-1.85-2.5 1.85.95-2.9-2.5-1.85h3.1l.95-2.9z",
};

function BrandIcon({ provider, size, color }: { provider: PreferredAi; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path fill={color} d={PATHS[provider]} />
    </Svg>
  );
}

export function AiBrandLogos({
  size = 14,
  provider = null,
  color = "#fff",
  style,
}: {
  size?: number;
  provider?: PreferredAi | null;
  /** Icon colour; web uses white on the pink Ask AI button. */
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const shown = provider ? [provider] : PREFERRED_AIS;
  return (
    <View style={[{ flexDirection: "row", alignItems: "center", gap: 4 }, style]} accessibilityElementsHidden>
      {shown.map((key) => (
        <BrandIcon key={key} provider={key} size={size} color={color} />
      ))}
    </View>
  );
}