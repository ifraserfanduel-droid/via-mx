import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";

import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export const AI_BROWSER_SNAP_POINTS = ["50%", "75%", "92%"] as const;
/** Default snap is 75% — three-quarter sheet. */
export const AI_BROWSER_DEFAULT_SNAP_INDEX = 1;

export function AiInAppBrowserSheet({
  url,
  onClose,
}: {
  url: string | null;
  onClose: (result: "cancel" | "dismiss") => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sheetRef = useRef<BottomSheet>(null);
  const snapPoints = useMemo(() => [...AI_BROWSER_SNAP_POINTS], []);
  const visible = Boolean(url);

  const finish = useCallback(
    (result: "cancel" | "dismiss") => {
      sheetRef.current?.close();
      onClose(result);
    },
    [onClose],
  );

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => sheetRef.current?.snapToIndex(AI_BROWSER_DEFAULT_SNAP_INDEX), 0);
    return () => clearTimeout(t);
  }, [visible, url]);

  const hostLabel = useMemo(() => {
    if (!url) return "";
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      return "Browser";
    }
  }, [url]);

  return (
    <AppModal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onClose={() => finish("cancel")}
      onRequestClose={() => finish("cancel")}
    >
      <View style={styles.root} pointerEvents="box-none">
        <Pressable
          style={styles.backdrop}
          accessibilityLabel="Close browser"
          onPress={() => finish("cancel")}
        />
        {url ? (
          <BottomSheet
            ref={sheetRef}
            index={AI_BROWSER_DEFAULT_SNAP_INDEX}
            snapPoints={snapPoints}
            enablePanDownToClose
            onClose={() => finish("dismiss")}
            backgroundStyle={{ backgroundColor: theme.bg }}
            handleIndicatorStyle={{ backgroundColor: theme.hairline }}
            topInset={insets.top}
          >
            <View style={[styles.toolbar, { borderBottomColor: theme.hairline }]}>
              <Text style={[styles.host, { color: theme.muted }]} numberOfLines={1}>
                {hostLabel}
              </Text>
              <CloseHitTarget onPress={() => finish("cancel")} label="Close" />
            </View>
            <BottomSheetView style={styles.webWrap}>
              <WebView
                source={{ uri: url }}
                style={styles.web}
                javaScriptEnabled
                domStorageEnabled
                sharedCookiesEnabled
                thirdPartyCookiesEnabled
                setSupportMultipleWindows={false}
                nestedScrollEnabled
                startInLoadingState
                renderLoading={() => (
                  <View style={styles.loading}>
                    <ActivityIndicator color="#E54877" />
                  </View>
                )}
              />
            </BottomSheetView>
          </BottomSheet>
        ) : null}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  host: {
    flex: 1,
    fontSize: 13,
    fontFamily: "SourceSans3_600SemiBold",
  },
  webWrap: {
    flex: 1,
    minHeight: 280,
  },
  web: {
    flex: 1,
    backgroundColor: "transparent",
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});