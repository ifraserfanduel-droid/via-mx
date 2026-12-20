import BottomSheet from "@gorhom/bottom-sheet";
import type { PreferredAi } from "@via-mx/shared/ai/launch";
import {
  isPersistableConversationUrl,
  providerFromUrl,
  providerHomeUrl,
} from "@via-mx/shared/ai/conversation-url";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import WebView from "react-native-webview";
import type { WebViewNavigation } from "react-native-webview";

import { AiHubSearchesPanel } from "@/components/ai/AiHubSearchesPanel";
import { AI_BROWSER_DEFAULT_SNAP_INDEX } from "@/components/ai/AiInAppBrowserSheet";
import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import type { AiHubOpenRequest, AiHubTab } from "@/lib/ai/ai-hub-portal";
import {
  HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT,
  shouldHideEmbeddedOAuthButtons,
} from "@/lib/ai/hide-embedded-oauth-buttons";
import { getLastUsedAiProvider, setLastUsedAiProvider } from "@/lib/ai/last-used-ai-provider";
import { launchPromptInAiHub } from "@/lib/ai/open-ai-hub";
import { pickConversationUrl, prefetchHubConversationUrls } from "@/lib/ai/prefetch-hub-conversations";
import { rememberConversationUrl, resolveConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { useWebViewSheetLoadState } from "@/lib/ai/webview-sheet-load";
import { postAiPromptLaunch } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const SHEET_HANDLE_HEIGHT = 24;
const HUB_TABS: { id: AiHubTab; provider?: PreferredAi; label: string }[] = [
  { id: "via", label: "Via-MX" },
  { id: "claude", provider: "claude", label: "Claude" },
  { id: "chatgpt", provider: "chatgpt", label: "ChatGPT" },
  { id: "grok", provider: "grok", label: "Grok" },
];

export function AiHubSheet({
  request,
  onClose,
}: {
  request: AiHubOpenRequest | null;
  onClose: (result: "cancel" | "dismiss") => void;
}) {
  const theme = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const sheetRef = useRef<BottomSheet>(null);
  const webRef = useRef<InstanceType<typeof WebView>>(null);
  const visible = Boolean(request);

  const [hubTab, setHubTab] = useState<AiHubTab>("via");
  const [launchTargetProvider, setLaunchTargetProvider] = useState<PreferredAi>("claude");
  const [urls, setUrls] = useState<Record<PreferredAi, string>>({
    claude: providerHomeUrl("claude"),
    chatgpt: providerHomeUrl("chatgpt"),
    grok: providerHomeUrl("grok"),
  });
  const [snapIndex, setSnapIndex] = useState(AI_BROWSER_DEFAULT_SNAP_INDEX);
  const [chromeHeight, setChromeHeight] = useState(88);
  const { loading, loadError, reset: resetWebLoad, webViewHandlers } = useWebViewSheetLoadState();

  const snapPoints = useMemo(
    () => [
      Math.round(windowHeight * 0.5),
      Math.round(windowHeight * 0.75),
      Math.round(windowHeight * 0.92),
    ],
    [windowHeight],
  );

  const sheetContentHeight = snapPoints[snapIndex] - SHEET_HANDLE_HEIGHT;
  const bodyHeight = Math.max(160, sheetContentHeight - chromeHeight);

  const activeProvider: PreferredAi | null =
    hubTab === "claude" || hubTab === "chatgpt" || hubTab === "grok" ? hubTab : null;
  const webUrl = activeProvider ? urls[activeProvider] : null;

  useEffect(() => {
    if (!request) return;
    const provider = request.initialProvider;
    setHubTab(request.initialTab);
    void (async () => {
      const lastUsed = await getLastUsedAiProvider();
      const target = request.pendingLaunch?.provider ?? lastUsed;
      setLaunchTargetProvider(target);
      if (request.pendingLaunch) await setLastUsedAiProvider(target);
    })();
    setUrls({
      claude: providerHomeUrl("claude"),
      chatgpt: providerHomeUrl("chatgpt"),
      grok: providerHomeUrl("grok"),
    });
    setSnapIndex(AI_BROWSER_DEFAULT_SNAP_INDEX);
    resetWebLoad();
    void (async () => {
      const resolved = await prefetchHubConversationUrls(request.mapId);
      setUrls((prev) => {
        const merged: Record<PreferredAi, string> = {
          claude: pickConversationUrl(prev.claude, resolved.claude),
          chatgpt: pickConversationUrl(prev.chatgpt, resolved.chatgpt),
          grok: pickConversationUrl(prev.grok, resolved.grok),
        };
        if (request.pendingLaunch) {
          merged[request.pendingLaunch.provider] = request.initialUrl;
        } else if (request.initialTab !== "via") {
          merged[provider] = request.initialUrl;
        }
        return merged;
      });
    })();
    if (request.pendingLaunch) {
      void postAiPromptLaunch(request.mapId, {
        provider: request.pendingLaunch.provider,
        prompt_text: request.pendingLaunch.prompt,
        summary: request.pendingLaunch.summary,
      }).catch(() => undefined);
    }
  }, [request, resetWebLoad]);

  const finish = useCallback(
    (result: "cancel" | "dismiss") => {
      sheetRef.current?.close();
      onClose(result);
    },
    [onClose],
  );

  const selectTab = useCallback(
    async (tab: AiHubTab) => {
      if (!request) return;
      if (tab === hubTab) return;
      setHubTab(tab);
      if (tab === "via") return;
      const provider = tab;
      const known = urls[provider];
      const nextUrl = isPersistableConversationUrl(known)
        ? known
        : await resolveConversationUrl(request.mapId, provider);
      setUrls((prev) => ({ ...prev, [provider]: nextUrl }));
      resetWebLoad();
      setLaunchTargetProvider(provider);
      void setLastUsedAiProvider(provider);
      request.onPreferredAi?.(provider);
    },
    [hubTab, request, resetWebLoad, urls],
  );

  const hideEmbeddedOAuth = useMemo(
    () => (webUrl ? shouldHideEmbeddedOAuthButtons(webUrl) : false),
    [webUrl],
  );
  const oauthInjection = hideEmbeddedOAuth ? HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT : undefined;

  const onLaunchPrompt = useCallback(
    (prompt: string, summary: string) => {
      if (!request) return;
      void launchPromptInAiHub({
        mapId: request.mapId,
        provider: launchTargetProvider,
        prompt,
        summary,
        setWebUrl: (url) => {
          setUrls((prev) => ({ ...prev, [launchTargetProvider]: url }));
          setHubTab(launchTargetProvider);
          resetWebLoad();
        },
        setTab: (tab) => setHubTab(tab),
      });
      void setLastUsedAiProvider(launchTargetProvider);
      request.onPreferredAi?.(launchTargetProvider);
    },
    [launchTargetProvider, request, resetWebLoad],
  );

  const onNavChange = useCallback(
    (nav: WebViewNavigation) => {
      if (!request || !activeProvider) return;
      if (shouldHideEmbeddedOAuthButtons(nav.url)) {
        webRef.current?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
      }
      if (isPersistableConversationUrl(nav.url) && providerFromUrl(nav.url) === activeProvider) {
        setUrls((prev) => ({ ...prev, [activeProvider]: nav.url }));
        void rememberConversationUrl(request.mapId, nav.url);
      }
    },
    [activeProvider, request],
  );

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
        <Pressable style={styles.backdrop} accessibilityLabel="Close AI hub" onPress={() => finish("cancel")} />
        {request ? (
          <BottomSheet
            ref={sheetRef}
            index={AI_BROWSER_DEFAULT_SNAP_INDEX}
            snapPoints={snapPoints}
            enableDynamicSizing={false}
            enableContentPanningGesture={hubTab === "via"}
            enablePanDownToClose
            bottomInset={0}
            onChange={(index) => {
              if (index >= 0) setSnapIndex(index);
            }}
            onClose={() => finish("dismiss")}
            backgroundStyle={{ backgroundColor: theme.bg }}
            handleIndicatorStyle={{ backgroundColor: theme.hairline }}
          >
            <View style={[styles.sheetBody, { height: sheetContentHeight }]}>
              <View
                style={[styles.chrome, { borderBottomColor: theme.hairline }]}
                onLayout={(event) => {
                  const h = Math.ceil(event.nativeEvent.layout.height);
                  if (h > 0 && h !== chromeHeight) setChromeHeight(h);
                }}
              >
                <View style={styles.chromeTop}>
                  <Text style={[styles.title, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>Ask AI</Text>
                  <CloseHitTarget onPress={() => finish("cancel")} label="Close" />
                </View>
                <View style={styles.tabs}>
                  {HUB_TABS.map((tab) => {
                    const active = hubTab === tab.id;
                    const launchDefault =
                      hubTab === "via" && tab.provider != null && tab.provider === launchTargetProvider;
                    const brand = theme.brand;
                    return (
                      <Pressable
                        key={tab.id}
                        onPress={() => void selectTab(tab.id)}
                        style={[
                          styles.tab,
                          active ? { borderBottomColor: brand, borderBottomWidth: 2 } : null,
                          launchDefault
                            ? {
                                backgroundColor: "rgba(229, 72, 119, 0.14)",
                                borderRadius: 8,
                                borderBottomColor: launchDefault && active ? brand : undefined,
                              }
                            : null,
                        ]}
                        accessibilityRole="tab"
                        accessibilityLabel={
                          launchDefault ? `${tab.label}, default for Via-MX searches` : tab.label
                        }
                        accessibilityState={{ selected: active || launchDefault }}
                      >
                        {tab.provider ? (
                          <View style={styles.tabProvider}>
                            <AiBrandLogos
                              provider={tab.provider}
                              size={14}
                              color={active || launchDefault ? theme.text : theme.muted}
                            />
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.tabLabel,
                                {
                                  color: active || launchDefault ? theme.text : theme.muted,
                                  fontFamily: launchDefault ? "SourceSans3_700Bold" : "SourceSans3_600SemiBold",
                                },
                              ]}
                            >
                              {tab.label}
                            </Text>
                            {launchDefault ? (
                              <Text style={[styles.defaultMarker, { color: brand }]}>Default</Text>
                            ) : null}
                          </View>
                        ) : (
                          <Text style={{ color: active ? theme.brand : theme.muted, fontFamily: "SourceSans3_700Bold", fontSize: 12 }}>
                            Via-MX
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              {hubTab === "via" ? (
                <View style={{ height: bodyHeight }}>
                  <AiHubSearchesPanel
                    map={request.map}
                    launchTargetProvider={launchTargetProvider}
                    onLaunch={onLaunchPrompt}
                  />
                </View>
              ) : webUrl ? (
                <View style={[styles.webSlot, { height: bodyHeight }]}>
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
                    key={`${activeProvider}:${webUrl}`}
                    ref={webRef}
                    source={{ uri: webUrl }}
                    style={{ height: bodyHeight, width: "100%" }}
                    javaScriptEnabled
                    domStorageEnabled
                    sharedCookiesEnabled
                    thirdPartyCookiesEnabled
                    setSupportMultipleWindows={false}
                    nestedScrollEnabled
                    injectedJavaScriptBeforeContentLoaded={oauthInjection ?? ""}
                    injectedJavaScript={oauthInjection ?? ""}
                    onLoadStart={webViewHandlers.onLoadStart}
                    onLoadEnd={() => {
                      webViewHandlers.onLoadEnd();
                      if (hideEmbeddedOAuth) {
                        webRef.current?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
                      }
                    }}
                    onNavigationStateChange={onNavChange}
                    onError={webViewHandlers.onError}
                    onHttpError={webViewHandlers.onHttpError}
                  />
                </View>
              ) : null}
            </View>
          </BottomSheet>
        ) : null}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(15, 23, 42, 0.45)" },
  sheetBody: { overflow: "hidden" },
  chrome: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingBottom: 4 },
  chromeTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 },
  title: { fontSize: 18 },
  tabs: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 4, marginTop: 4 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 6, minHeight: 48 },
  tabProvider: { alignItems: "center", gap: 2, paddingHorizontal: 2 },
  tabLabel: { fontSize: 9, fontFamily: "SourceSans3_600SemiBold", textAlign: "center" },
  defaultMarker: { fontSize: 8, fontFamily: "SourceSans3_700Bold", textTransform: "uppercase", letterSpacing: 0.3 },
  webSlot: { width: "100%", backgroundColor: "#fff" },
  feedback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    zIndex: 2,
  },
  feedbackTitle: { fontSize: 16, fontFamily: "SourceSans3_600SemiBold", textAlign: "center" },
  feedbackBody: { fontSize: 14, fontFamily: "SourceSans3_400Regular", textAlign: "center", lineHeight: 20 },
  loadingLabel: { fontSize: 14, fontFamily: "SourceSans3_400Regular" },
});