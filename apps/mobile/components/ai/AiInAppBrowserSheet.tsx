import BottomSheet from "@gorhom/bottom-sheet";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import WebView from "react-native-webview";
import type { WebViewNavigation } from "react-native-webview";

import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import {
  HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT,
  shouldHideEmbeddedOAuthButtons,
} from "@/lib/ai/hide-embedded-oauth-buttons";
import { useTheme } from "@/providers/ThemeProvider";

/** Default snap is 75% — three-quarter sheet (pixel snap points from window height). */
export const AI_BROWSER_DEFAULT_SNAP_INDEX = 1;

/** @gorhom/bottom-sheet default handle height (indicator + padding). */
const SHEET_HANDLE_HEIGHT = 24;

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
  const webRef = useRef<InstanceType<typeof WebView>>(null);
  const visible = Boolean(url);
  const [snapIndex, setSnapIndex] = useState(AI_BROWSER_DEFAULT_SNAP_INDEX);
  const [toolbarHeight, setToolbarHeight] = useState(44);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const snapPoints = useMemo(
    () => [
      Math.round(windowHeight * 0.5),
      Math.round(windowHeight * 0.75),
      Math.round(windowHeight * 0.92),
    ],
    [windowHeight],
  );

  const webViewportHeight = useMemo(() => {
    const sheetHeight = snapPoints[snapIndex] ?? snapPoints[AI_BROWSER_DEFAULT_SNAP_INDEX];
    const belowHandle = sheetHeight - SHEET_HANDLE_HEIGHT;
    return Math.max(160, belowHandle - toolbarHeight);
  }, [snapIndex, snapPoints, toolbarHeight]);

  useEffect(() => {
    if (!url) return;
    setSnapIndex(AI_BROWSER_DEFAULT_SNAP_INDEX);
    setLoading(true);
    setLoadError(null);
  }, [url]);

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

  const hideEmbeddedOAuth = useMemo(() => (url ? shouldHideEmbeddedOAuthButtons(url) : false), [url]);
  const oauthInjection = hideEmbeddedOAuth ? HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT : undefined;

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
            onChange={(index) => {
              if (index >= 0) setSnapIndex(index);
            }}
            onClose={() => finish("dismiss")}
            backgroundStyle={{ backgroundColor: theme.bg }}
            handleIndicatorStyle={{ backgroundColor: theme.hairline }}
          >
            <View
              style={[styles.sheetBody, { height: snapPoints[snapIndex] - SHEET_HANDLE_HEIGHT }]}
            >
              <View
                style={[styles.toolbar, { borderBottomColor: theme.hairline }]}
                onLayout={(event) => {
                  const h = Math.ceil(event.nativeEvent.layout.height);
                  if (h > 0 && h !== toolbarHeight) setToolbarHeight(h);
                }}
              >
                <Text style={[styles.host, { color: theme.muted }]} numberOfLines={1}>
                  {hostLabel}
                </Text>
                <CloseHitTarget onPress={() => finish("cancel")} label="Close" />
              </View>
              <View style={[styles.webSlot, { height: webViewportHeight }]}>
                {loadError ? (
                  <View style={styles.feedback}>
                    <Text style={[styles.feedbackTitle, { color: theme.text }]}>Could not open this page</Text>
                    <Text style={[styles.feedbackBody, { color: theme.muted }]}>{loadError}</Text>
                  </View>
                ) : null}
                {loading && !loadError ? (
                  <View style={styles.feedback} pointerEvents="none">
                    <ActivityIndicator color="#E54877" size="large" />
                    <Text style={[styles.loadingLabel, { color: theme.muted }]}>Loading…</Text>
                  </View>
                ) : null}
                <WebView
                  ref={webRef}
                  source={{ uri: url }}
                  style={{ height: webViewportHeight, width: "100%" }}
                  javaScriptEnabled
                  domStorageEnabled
                  sharedCookiesEnabled
                  thirdPartyCookiesEnabled
                  setSupportMultipleWindows={false}
                  nestedScrollEnabled
                  injectedJavaScriptBeforeContentLoaded={oauthInjection ?? ""}
                  injectedJavaScript={oauthInjection ?? ""}
                  onLoadStart={() => {
                    setLoading(true);
                    setLoadError(null);
                  }}
                  onLoadEnd={() => {
                    setLoading(false);
                    if (hideEmbeddedOAuth) {
                      webRef.current?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
                    }
                  }}
                  onNavigationStateChange={(nav: WebViewNavigation) => {
                    if (shouldHideEmbeddedOAuthButtons(nav.url)) {
                      webRef.current?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
                    }
                  }}
                  onError={(event: { nativeEvent: { description?: string } }) => {
                    setLoading(false);
                    setLoadError(event.nativeEvent.description || "The page failed to load in the in-app browser.");
                  }}
                  onHttpError={(event: { nativeEvent: { statusCode: number } }) => {
                    const status = event.nativeEvent.statusCode;
                    if (status >= 400) {
                      setLoading(false);
                      setLoadError(`Server returned HTTP ${status}. Try again or open this link in your browser.`);
                    }
                  }}
                />
              </View>
            </View>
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
    overflow: "hidden",
  },
  toolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  host: {
    flex: 1,
    fontSize: 13,
    fontFamily: "SourceSans3_600SemiBold",
  },
  webSlot: {
    width: "100%",
    backgroundColor: "#fff",
  },
  feedback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
  },
  feedbackTitle: {
    fontSize: 16,
    fontFamily: "SourceSans3_600SemiBold",
    textAlign: "center",
  },
  feedbackBody: {
    fontSize: 14,
    fontFamily: "SourceSans3_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  loadingLabel: {
    fontSize: 14,
    fontFamily: "SourceSans3_400Regular",
  },
});