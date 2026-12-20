import type { PreferredAi } from "@via-mx/shared/ai/launch";
import { providerFromUrl, isPersistableConversationUrl } from "@via-mx/shared/ai/conversation-url";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import type { WebViewHttpErrorEvent, WebViewErrorEvent } from "react-native-webview/lib/WebViewTypes";
import type { WebViewNavigation } from "react-native-webview";

import {
  HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT,
  shouldHideEmbeddedOAuthButtons,
} from "@/lib/ai/hide-embedded-oauth-buttons";
import { rememberConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDERS: PreferredAi[] = ["claude", "chatgpt", "grok"];

function isCloudflareChallengePage(url: string, title?: string | null): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("challenges.cloudflare.com")) return true;
    if (/\/cdn-cgi\/challenge/i.test(url)) return true;
  } catch {
    // ignore
  }
  const t = (title ?? "").toLowerCase();
  return t.includes("just a moment") || t.includes("performing security verification");
}

function isTransientClaudeHttpError(statusCode: number, pageUrl: string): boolean {
  if (statusCode !== 403) return false;
  try {
    return new URL(pageUrl).hostname.toLowerCase().includes("claude.ai");
  } catch {
    return false;
  }
}

export type ProviderLoadState = Record<PreferredAi, { loading: boolean; error: string | null }>;

export const INITIAL_PROVIDER_LOAD: ProviderLoadState = {
  claude: { loading: false, error: null },
  chatgpt: { loading: false, error: null },
  grok: { loading: false, error: null },
};

export function AiHubProviderWebViews({
  mapId,
  activeProvider,
  bodyHeight,
  sources,
  loadByProvider,
  onLoadByProviderChange,
  remountEpoch,
}: {
  mapId: string;
  /** When null (Via-MX tab), WebViews stay mounted underneath the searches overlay. */
  activeProvider: PreferredAi | null;
  bodyHeight: number;
  sources: Partial<Record<PreferredAi, string>>;
  loadByProvider: ProviderLoadState;
  onLoadByProviderChange: (
    updater: (prev: ProviderLoadState) => ProviderLoadState,
  ) => void;
  remountEpoch: Partial<Record<PreferredAi, number>>;
}) {
  const theme = useTheme();
  const webRefs = useRef<Partial<Record<PreferredAi, InstanceType<typeof WebView>>>>({});
  const inFlightRef = useRef<Partial<Record<PreferredAi, boolean>>>({});
  const paintedRef = useRef<Partial<Record<PreferredAi, boolean>>>({});
  const [, setPaintedTick] = useState(0);

  const patchLoad = useCallback(
    (provider: PreferredAi, patch: Partial<ProviderLoadState[PreferredAi]>) => {
      onLoadByProviderChange((prev) => ({
        ...prev,
        [provider]: { ...prev[provider], ...patch },
      }));
    },
    [onLoadByProviderChange],
  );

  const markPainted = useCallback(
    (provider: PreferredAi) => {
      if (paintedRef.current[provider]) {
        inFlightRef.current[provider] = false;
        patchLoad(provider, { loading: false, error: null });
        return;
      }
      paintedRef.current[provider] = true;
      inFlightRef.current[provider] = false;
      patchLoad(provider, { loading: false, error: null });
      setPaintedTick((tick) => tick + 1);
    },
    [patchLoad],
  );

  useEffect(() => {
    for (const provider of PROVIDERS) {
      if ((remountEpoch[provider] ?? 0) > 0) {
        paintedRef.current[provider] = false;
      }
    }
  }, [remountEpoch]);

  useEffect(() => {
    if (activeProvider && paintedRef.current[activeProvider]) {
      patchLoad(activeProvider, { loading: false, error: null });
    }
  }, [activeProvider, patchLoad]);

  const makeNavChange = useCallback(
    (provider: PreferredAi) => (nav: WebViewNavigation) => {
      if (shouldHideEmbeddedOAuthButtons(nav.url)) {
        webRefs.current[provider]?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
      }
      if (isPersistableConversationUrl(nav.url) && providerFromUrl(nav.url) === provider) {
        void rememberConversationUrl(mapId, nav.url);
      }
      if (isCloudflareChallengePage(nav.url, nav.title)) {
        markPainted(provider);
        return;
      }
      if (!nav.loading) {
        markPainted(provider);
      }
    },
    [mapId, markPainted],
  );

  const activeLoad = activeProvider ? loadByProvider[activeProvider] : null;
  const activeUri = activeProvider ? sources[activeProvider] : undefined;
  const showOverlays = activeProvider != null;
  const activeAlreadyPainted = activeProvider ? Boolean(paintedRef.current[activeProvider]) : false;

  return (
    <View style={[styles.webSlot, { height: bodyHeight }]} collapsable={false}>
      {showOverlays && !activeUri ? (
        <View style={styles.feedback}>
          <ActivityIndicator color="#E54877" size="large" />
          <Text style={[styles.loadingLabel, { color: theme.muted }]}>Preparing…</Text>
        </View>
      ) : null}
      {showOverlays && activeLoad?.error ? (
        <View style={styles.feedback}>
          <Text style={[styles.feedbackTitle, { color: theme.text }]}>Could not open this page</Text>
          <Text style={[styles.feedbackBody, { color: theme.muted }]}>{activeLoad.error}</Text>
        </View>
      ) : null}
      {showOverlays && activeLoad?.loading && !activeLoad.error && activeUri && !activeAlreadyPainted ? (
        <View style={styles.feedback} pointerEvents="none">
          <ActivityIndicator color="#E54877" size="large" />
          <Text style={[styles.loadingLabel, { color: theme.muted }]}>Loading…</Text>
        </View>
      ) : null}
      {PROVIDERS.map((provider) => {
        const uri = sources[provider];
        if (!uri) return null;
        const isActive = activeProvider != null && provider === activeProvider;
        const hideOAuth = shouldHideEmbeddedOAuthButtons(uri);
        const oauthInjection = hideOAuth ? HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT : undefined;
        const epoch = remountEpoch[provider] ?? 0;
        const layerZ = isActive ? 2 : 1;
        return (
          <View
            key={provider}
            collapsable={false}
            style={[styles.layer, { height: bodyHeight, zIndex: layerZ }]}
            pointerEvents={isActive ? "auto" : "none"}
          >
            <WebView
              key={`${provider}:${epoch}:${uri}`}
              ref={(ref) => {
                if (ref) webRefs.current[provider] = ref;
              }}
              source={{ uri }}
              style={{ height: bodyHeight, width: "100%", opacity: isActive ? 1 : 0.01 }}
              javaScriptEnabled
              domStorageEnabled
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              setSupportMultipleWindows={false}
              nestedScrollEnabled
              cacheEnabled
              androidLayerType={Platform.OS === "android" ? "hardware" : undefined}
              injectedJavaScriptBeforeContentLoaded={oauthInjection ?? ""}
              injectedJavaScript={oauthInjection ?? ""}
              onLoadStart={() => {
                inFlightRef.current[provider] = true;
                if (!paintedRef.current[provider] && activeProvider === provider) {
                  patchLoad(provider, { loading: true, error: null });
                }
              }}
              onLoadEnd={() => {
                markPainted(provider);
                if (hideOAuth) {
                  webRefs.current[provider]?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
                }
              }}
              onNavigationStateChange={makeNavChange(provider)}
              onError={(event: WebViewErrorEvent): void => {
                inFlightRef.current[provider] = false;
                patchLoad(provider, {
                  loading: false,
                  error: event.nativeEvent.description || "The page failed to load in the in-app browser.",
                });
              }}
              onHttpError={(event: WebViewHttpErrorEvent): void => {
                const { statusCode, url: failedUrl } = event.nativeEvent;
                if (statusCode < 400) return;
                if (isTransientClaudeHttpError(statusCode, failedUrl ?? uri)) return;
                if (!inFlightRef.current[provider]) return;
                patchLoad(provider, {
                  loading: false,
                  error: `Server returned HTTP ${statusCode}. Try again later.`,
                });
              }}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  webSlot: { width: "100%", backgroundColor: "#fff" },
  layer: { position: "absolute", left: 0, right: 0, top: 0, width: "100%" },
  feedback: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
    backgroundColor: "rgba(15, 23, 42, 0.92)",
    zIndex: 3,
  },
  feedbackTitle: { fontSize: 16, fontFamily: "SourceSans3_600SemiBold", textAlign: "center" },
  feedbackBody: { fontSize: 14, fontFamily: "SourceSans3_400Regular", textAlign: "center", lineHeight: 20 },
  loadingLabel: { fontSize: 14, fontFamily: "SourceSans3_400Regular" },
});