import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Root container for full-screen RN modals. Android pageSheet modals are full-screen and
 * need an explicit top inset; iOS sheets still benefit from consistent padding.
 */
export function ModalScreen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const insets = useSafeAreaInsets();
  const topPad = Math.max(insets.top, 12);
  return (
    <SafeAreaView edges={["bottom", "left", "right"]} style={[{ flex: 1, paddingTop: topPad }, style]}>
      {children}
    </SafeAreaView>
  );
}