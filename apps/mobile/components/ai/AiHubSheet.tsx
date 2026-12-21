import BottomSheet, { BottomSheetHandle } from "@gorhom/bottom-sheet";
import { PREFERRED_AIS, type PreferredAi } from "@via-mx/shared/ai/launch";
import { providerHomeUrl } from "@via-mx/shared/ai/conversation-url";
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import {
  AiHubProviderWebViews,
  INITIAL_PROVIDER_LOAD,
  type ProviderLoadState,
} from "@/components/ai/AiHubProviderWebViews";
import { AiHubSearchesPanel } from "@/components/ai/AiHubSearchesPanel";
import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { setAndroidAiHubDismiss, type AiHubOpenRequest, type AiHubTab } from "@/lib/ai/ai-hub-portal";
import { getLastUsedAiProvider, setLastUsedAiProvider } from "@/lib/ai/last-used-ai-provider";
import { launchPromptInAiHub } from "@/lib/ai/open-ai-hub";
import { pickConversationUrl, prefetchHubConversationUrls } from "@/lib/ai/prefetch-hub-conversations";
import { postAiPromptLaunch } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

/** @gorhom/bottom-sheet default handle: padding + indicator (measured chrome is added separately). */
const SHEET_HANDLE_CHROME_OFFSET = 24;
/** Hub opens at 75% height; no 50% stop so pan-down-to-close does not park mid-sheet. */
const AI_HUB_DEFAULT_SNAP_INDEX = 0;
const AI_TAB_LABELS: Record<PreferredAi, string> = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  grok: "Grok",
  gemini: "Gemini",
};

const HUB_TABS: { id: AiHubTab; provider?: PreferredAi; label: string }[] = [
  { id: "via", label: "Via-MX" },
  ...PREFERRED_AIS.map((provider) => ({
    id: provider as AiHubTab,
    provider,
    label: AI_TAB_LABELS[provider],
  })),
];

const MemoizedProviderWebViews = memo(AiHubProviderWebViews);

function providerFromHubTab(tab: AiHubTab): PreferredAi | null {
  return tab === "via" ? null : tab;
}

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
  const hubTabRef = useRef<AiHubTab>("via");
  const visible = Boolean(request);

  const [hubTab, setHubTab] = useState<AiHubTab>("via");
  const [launchTargetProvider, setLaunchTargetProvider] = useState<PreferredAi>("claude");
  const [webSources, setWebSources] = useState<Partial<Record<PreferredAi, string>>>({});
  const [providerLoad, setProviderLoad] = useState<ProviderLoadState>(INITIAL_PROVIDER_LOAD);
  const [remountEpoch, setRemountEpoch] = useState<Partial<Record<PreferredAi, number>>>({});
  const [snapIndex, setSnapIndex] = useState(AI_HUB_DEFAULT_SNAP_INDEX);
  const [handleHeight, setHandleHeight] = useState(SHEET_HANDLE_CHROME_OFFSET + 88);

  const snapPoints = useMemo(
    () => [Math.round(windowHeight * 0.75), Math.round(windowHeight * 0.92)],
    [windowHeight],
  );

  const bodyHeight = Math.max(160, snapPoints[snapIndex] - handleHeight);

  const activeProvider = providerFromHubTab(hubTab);

  hubTabRef.current = hubTab;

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
    setSnapIndex(AI_HUB_DEFAULT_SNAP_INDEX);
    void (async () => {
      const resolved = await prefetchHubConversationUrls(request.mapId);
      const merged = Object.fromEntries(
        PREFERRED_AIS.map((p) => [p, pickConversationUrl(providerHomeUrl(p), resolved[p])]),
      ) as Record<PreferredAi, string>;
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
      if (!request || hubTabRef.current === tab) return;
      setHubTab(tab);
      if (tab !== "via") {
        setLaunchTargetProvider(tab);
        void setLastUsedAiProvider(tab);
        request.onPreferredAi?.(tab);
      }
    },
    [request],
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

  const renderHandle = useCallback(
    (props: ComponentProps<typeof BottomSheetHandle>) => (
      <View
        onLayout={(event) => {
          const h = Math.ceil(event.nativeEvent.layout.height);
          if (h > 0) {
            setHandleHeight((prev) => (prev === h ? prev : h));
          }
        }}
      >
        <BottomSheetHandle
          {...props}
          indicatorStyle={{ backgroundColor: theme.hairline }}
        >
          <View style={[styles.chrome, { borderBottomColor: theme.hairline }]}>
            <View style={styles.chromeTop}>
              <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Ask AI</Text>
              <CloseHitTarget onPress={beginDismiss} label="Close" />
            </View>
            <View style={styles.tabsRow}>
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
                    hitSlop={{ top: 4, bottom: 4 }}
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
                      <Text
                        numberOfLines={1}
                        style={{
                          color: active ? theme.brand : theme.muted,
                          fontFamily: "PixelifySans_700Bold",
                          fontSize: 12,
                        }}
                      >
                        Via-MX
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </BottomSheetHandle>
      </View>
    ),
    [beginDismiss, hubTab, launchTargetProvider, selectTab, theme],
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
      <GestureHandlerRootView style={styles.root}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close AI hub" onPress={beginDismiss} />
        {request ? (
          <BottomSheet
            ref={sheetRef}
            index={AI_HUB_DEFAULT_SNAP_INDEX}
            snapPoints={snapPoints}
            enableDynamicSizing={false}
            enableContentPanningGesture={false}
            enableHandlePanningGesture
            enablePanDownToClose
            overDragResistanceFactor={0}
            bottomInset={0}
            handleComponent={renderHandle}
            onChange={(index) => {
              if (index >= 0) setSnapIndex(index);
            }}
            onClose={() => settleClosed("dismiss")}
            backgroundStyle={{ backgroundColor: theme.bg }}
          >
            <View style={[styles.bodyStack, { height: bodyHeight }]} collapsable={false} removeClippedSubviews={false}>
              <MemoizedProviderWebViews
                mapId={request.mapId}
                activeProvider={activeProvider}
                bodyHeight={bodyHeight}
                sources={webSources}
                loadByProvider={providerLoad}
                onLoadByProviderChange={setProviderLoad}
                remountEpoch={remountEpoch}
              />
              <View
                style={[
                  styles.viaOverlay,
                  { height: bodyHeight, backgroundColor: theme.bg },
                  hubTab !== "via" ? styles.viaOverlayHidden : null,
                ]}
                pointerEvents={hubTab === "via" ? "auto" : "none"}
                accessibilityElementsHidden={hubTab !== "via"}
                importantForAccessibility={hubTab === "via" ? "auto" : "no-hide-descendants"}
              >
                <AiHubSearchesPanel
                  map={request.map}
                  launchTargetProvider={launchTargetProvider}
                  onLaunch={onLaunchPrompt}
                  onPullDownAtTop={beginDismiss}
                />
              </View>
            </View>
          </BottomSheet>
        ) : null}
      </GestureHandlerRootView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(15, 23, 42, 0.45)" },
  chrome: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingBottom: 4 },
  chromeTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 4 },
  title: { fontSize: 18 },
  tabsRow: { flexDirection: "row", width: "100%", marginTop: 4, alignItems: "flex-end" },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
    minHeight: 48,
    minWidth: 0,
    paddingHorizontal: 2,
  },
  tabProvider: { alignItems: "center", gap: 2, width: "100%" },
  tabLabel: { fontSize: 9, fontFamily: "PixelifySans_600SemiBold", textAlign: "center" },
  bodyStack: { position: "relative", width: "100%", overflow: "hidden" },
  viaOverlay: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 3 },
  viaOverlayHidden: { opacity: 0 },
});