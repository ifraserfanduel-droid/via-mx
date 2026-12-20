import BottomSheet from "@gorhom/bottom-sheet";
import type { PreferredAi } from "@via-mx/shared/ai/launch";
import { providerHomeUrl } from "@via-mx/shared/ai/conversation-url";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import {
  AiHubProviderWebViews,
  INITIAL_PROVIDER_LOAD,
  type ProviderLoadState,
} from "@/components/ai/AiHubProviderWebViews";
import { AiHubSearchesPanel } from "@/components/ai/AiHubSearchesPanel";
import { AI_BROWSER_DEFAULT_SNAP_INDEX } from "@/components/ai/AiInAppBrowserSheet";
import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { setAndroidAiHubDismiss, type AiHubOpenRequest, type AiHubTab } from "@/lib/ai/ai-hub-portal";
import { getLastUsedAiProvider, setLastUsedAiProvider } from "@/lib/ai/last-used-ai-provider";
import { launchPromptInAiHub } from "@/lib/ai/open-ai-hub";
import { pickConversationUrl, prefetchHubConversationUrls } from "@/lib/ai/prefetch-hub-conversations";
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
  const visible = Boolean(request);

  const [hubTab, setHubTab] = useState<AiHubTab>("via");
  const [launchTargetProvider, setLaunchTargetProvider] = useState<PreferredAi>("claude");
  const [webSources, setWebSources] = useState<Partial<Record<PreferredAi, string>>>({});
  const [providerLoad, setProviderLoad] = useState<ProviderLoadState>(INITIAL_PROVIDER_LOAD);
  const [remountEpoch, setRemountEpoch] = useState<Partial<Record<PreferredAi, number>>>({});
  const [snapIndex, setSnapIndex] = useState(AI_BROWSER_DEFAULT_SNAP_INDEX);
  const [chromeHeight, setChromeHeight] = useState(88);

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

  useEffect(() => {
    if (!request) {
      setWebSources({});
      setProviderLoad(INITIAL_PROVIDER_LOAD);
      setRemountEpoch({});
      return;
    }
    const provider = request.initialProvider;
    setHubTab(request.initialTab);
    void (async () => {
      const lastUsed = await getLastUsedAiProvider();
      const target = request.pendingLaunch?.provider ?? lastUsed;
      setLaunchTargetProvider(target);
      if (request.pendingLaunch) await setLastUsedAiProvider(target);
    })();
    setWebSources({});
    setProviderLoad(INITIAL_PROVIDER_LOAD);
    setRemountEpoch({});
    setSnapIndex(AI_BROWSER_DEFAULT_SNAP_INDEX);
    void (async () => {
      const resolved = await prefetchHubConversationUrls(request.mapId);
      const merged: Record<PreferredAi, string> = {
        claude: pickConversationUrl(providerHomeUrl("claude"), resolved.claude),
        chatgpt: pickConversationUrl(providerHomeUrl("chatgpt"), resolved.chatgpt),
        grok: pickConversationUrl(providerHomeUrl("grok"), resolved.grok),
      };
      if (request.pendingLaunch) {
        merged[request.pendingLaunch.provider] = request.initialUrl;
      } else if (request.initialTab !== "via") {
        merged[provider] = request.initialUrl;
      }
      setWebSources(merged);
    })();
    if (request.pendingLaunch) {
      void postAiPromptLaunch(request.mapId, {
        provider: request.pendingLaunch.provider,
        prompt_text: request.pendingLaunch.prompt,
        summary: request.pendingLaunch.summary,
      }).catch(() => undefined);
    }
  }, [request]);

  const settleClosed = useCallback(
    (result: "cancel" | "dismiss") => {
      onClose(result);
    },
    [onClose],
  );

  const beginDismiss = useCallback(() => {
    sheetRef.current?.close();
  }, []);

  useEffect(() => {
    setAndroidAiHubDismiss(beginDismiss);
    return () => setAndroidAiHubDismiss(null);
  }, [beginDismiss]);

  const selectTab = useCallback(
    (tab: AiHubTab) => {
      if (!request) return;
      if (tab === hubTab) return;
      setHubTab(tab);
      if (tab === "via") return;
      setLaunchTargetProvider(tab);
      void setLastUsedAiProvider(tab);
      request.onPreferredAi?.(tab);
    },
    [hubTab, request],
  );

  const onLaunchPrompt = useCallback(
    (prompt: string, summary: string) => {
      if (!request) return;
      void launchPromptInAiHub({
        mapId: request.mapId,
        provider: launchTargetProvider,
        prompt,
        summary,
        setWebUrl: (url) => {
          const p = launchTargetProvider;
          setWebSources((prev) => ({ ...prev, [p]: url }));
          setRemountEpoch((prev) => ({ ...prev, [p]: (prev[p] ?? 0) + 1 }));
          setProviderLoad((prev) => ({
            ...prev,
            [p]: { loading: true, error: null },
          }));
          setHubTab(p);
        },
        setTab: (tab) => setHubTab(tab),
      });
      void setLastUsedAiProvider(launchTargetProvider);
      request.onPreferredAi?.(launchTargetProvider);
    },
    [launchTargetProvider, request],
  );

  return (
    <AppModal
      visible={visible}
      transparent
      animationType={Platform.OS === "android" ? "none" : "fade"}
      statusBarTranslucent
      onClose={beginDismiss}
      onRequestClose={beginDismiss}
    >
      <View style={styles.root}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close AI hub" onPress={beginDismiss} />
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
            onClose={() => settleClosed("dismiss")}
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
                  <CloseHitTarget onPress={beginDismiss} label="Close" />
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
                        onPress={() => selectTab(tab.id)}
                        style={[styles.tab, active ? { borderBottomColor: brand, borderBottomWidth: 2 } : null]}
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
                              color={active ? theme.text : launchDefault ? brand : theme.muted}
                            />
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.tabLabel,
                                { color: active ? theme.text : theme.muted },
                              ]}
                            >
                              {tab.label}
                            </Text>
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
              <View style={[styles.bodyStack, { height: bodyHeight }]}>
                <AiHubProviderWebViews
                  mapId={request.mapId}
                  activeProvider={activeProvider}
                  bodyHeight={bodyHeight}
                  sources={webSources}
                  loadByProvider={providerLoad}
                  onLoadByProviderChange={setProviderLoad}
                  remountEpoch={remountEpoch}
                />
                {hubTab === "via" ? (
                  <View style={[styles.viaOverlay, { height: bodyHeight, backgroundColor: theme.bg }]}>
                    <AiHubSearchesPanel
                      map={request.map}
                      launchTargetProvider={launchTargetProvider}
                      onLaunch={onLaunchPrompt}
                    />
                  </View>
                ) : null}
              </View>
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
  bodyStack: { position: "relative", width: "100%" },
  viaOverlay: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 3 },
});