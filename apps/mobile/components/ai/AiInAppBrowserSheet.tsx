import BottomSheet, { BottomSheetView } from "@gorhom/bottom-sheet";
import { useCallback, useMemo, useRef } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { WebView } from "react-native-webview";

import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

/** Default snap is 75% — three-quarter sheet (pixel snap points from window height). */
export const AI_BROWSER_DEFAULT_SNAP_INDEX = 1;

export function AiInAppBrowserSheet({
  url,
  onClose,
}: {
  url: string | null;
  onClose: (result: "cancel" | "dismiss") => void;
}) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const sheetRef = useRef<BottomSheet>(null);
  const visible = Boolean(url);

  const snapPoints = useMemo(
    () => [
      Math.round(windowHeight * 0.5),
      Math.round(windowHeight * 0.75),
      Math.round(windowHeight * 0.92),
    ],
    [windowHeight],
  );

  const finish = useCallback(
    (result: "cancel" | "dismiss") => {
      sheetRef.current?.close();
      onClose(result);
    },
    [onClose],
  );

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
      <View style={styles.root}>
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
            enableDynamicSizing={false}
            enableContentPanningGesture={false}
            enablePanDownToClose
            bottomInset={0}
            onClose={() => finish("dismiss")}
            backgroundStyle={{ backgroundColor: theme.bg }}
            handleIndicatorStyle={{ backgroundColor: theme.hairline }}
          >
            <BottomSheetView style={styles.sheetBody}>
              <View style={[styles.toolbar, { borderBottomColor: theme.hairline }]}>
                <Text style={[styles.host, { color: theme.muted }]} numberOfLines={1}>
                  {hostLabel}
                </Text>
                <CloseHitTarget onPress={() => finish("cancel")} label="Close" />
              </View>
              <WebView
                source={{ uri: url }}
                style={styles.web}
                containerStyle={styles.webContainer}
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
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
  },
  sheetBody: {
    flex: 1,
    paddingBottom: 0,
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
  webContainer: {
    flex: 1,
  },
  web: {
    flex: 1,
    width: "100%",
    backgroundColor: "transparent",
  },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
});