import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import type { PreferredAi } from "@via-mx/shared/ai/launch";

import { AskAiButton } from "@/components/atlas/AskAiButton";
import { LocationButton } from "@/components/map/LocationButton";
import type { WayBack } from "@/lib/map/way-back";

export function MapControlRail({
  style,
  tucked,
  onAskAi,
  preferredAi = null,
  way,
  onLocate,
}: {
  style?: StyleProp<ViewStyle>;
  tucked?: boolean;
  onAskAi: () => void;
  preferredAi?: PreferredAi | null;
  way: WayBack;
  onLocate: () => void;
}) {
  if (tucked) return null;

  return (
    <View style={[styles.rail, style]} pointerEvents="box-none">
      <View style={styles.middle} pointerEvents="box-none">
        <LocationButton way={way} onPress={onLocate} />
      </View>
      <AskAiButton onPress={onAskAi} preferredAi={preferredAi} />
    </View>
  );
}

const styles = StyleSheet.create({
  rail: { flexDirection: "row", alignItems: "flex-end", zIndex: 40 },
  middle: { flex: 1, alignItems: "center" },
});
