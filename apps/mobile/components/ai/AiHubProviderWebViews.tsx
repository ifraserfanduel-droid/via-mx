import { PREFERRED_AIS, type PreferredAi } from "@via-mx/shared/ai/launch";
import { providerFromUrl, isPersistableConversationUrl } from "@via-mx/shared/ai/conversation-url";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import type { WebViewHttpErrorEvent, WebViewErrorEvent, WebViewMessageEvent } from "react-native-webview/lib/WebViewTypes";
import type { WebViewNavigation } from "react-native-webview";

import { isProviderCallback } from "@via-mx/shared/ai/connector-callbacks";
import { isConnectorSettingsPage, parseApprovalRequest } from "@/lib/ai/connector-approval";
import {
  HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT,
  shouldHideEmbeddedOAuthButtons,
} from "@/lib/ai/hide-embedded-oauth-buttons";
import { logHubWebView } from "@/lib/ai/hub-webview-log";
import {
  canFillPage,
  canGuidePage,
  confirmScript,
  fillScript,
  guideScript,
  NO_PASSKEYS_SCRIPT,
  parsePageMessage,
  type FillJob,
  type SetupStep,
} from "@/lib/ai/page-assistant";
import { rememberConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { MCP_URL, webAppOrigin } from "@/lib/env-web";
import { getSupabase } from "@/lib/supabase";
import { approveConnector } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDERS = PREFERRED_AIS;
const PROVIDER_NAMES: Record<PreferredAi, string> = { claude: "Claude", chatgpt: "ChatGPT", grok: "Grok", gemini: "Gemini" };

const PROGRESS_CLEAR = 0.85;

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

export const INITIAL_PROVIDER_LOAD: ProviderLoadState = Object.fromEntries(
  PREFERRED_AIS.map((provider) => [provider, { loading: false, error: null }]),
) as ProviderLoadState;

export function AiHubProviderWebViews({
  mapId,
  activeProvider,
  bodyHeight,
  sources,
  loadByProvider,
  onLoadByProviderChange,
  remountEpoch,
  fillJob,
  onFillResult,
  guide,
  linkConfirms,
  onSetupStep,
  onUrlChange,
}: {
  mapId: string;
  activeProvider: PreferredAi | null;
  bodyHeight: number;
  sources: Partial<Record<PreferredAi, string>>;
  loadByProvider: ProviderLoadState;
  onLoadByProviderChange: (
    updater: (prev: ProviderLoadState) => ProviderLoadState,
  ) => void;
  remountEpoch: Partial<Record<PreferredAi, number>>;
  /** Text waiting to go into the active provider's message box. */
  fillJob: FillJob | null;
  onFillResult: (provider: PreferredAi, id: string, ok: boolean) => void;
  /** Connector walkthrough for the active provider; null once it is connected. */
  guide: { active: boolean } | null;
  /** Goes up each time the user confirms the filled-in connector link. */
  linkConfirms: number;
  onSetupStep: (provider: PreferredAi, step: SetupStep) => void;
  onUrlChange: (provider: PreferredAi, url: string) => void;
}) {
  const theme = useTheme();
  const webRefs = useRef<Partial<Record<PreferredAi, InstanceType<typeof WebView>>>>({});
  const inFlightRef = useRef<Partial<Record<PreferredAi, boolean>>>({});
  const settledRef = useRef<Partial<Record<PreferredAi, boolean>>>({});
  const pageUrlRef = useRef<Partial<Record<PreferredAi, string>>>({});
  const [blockingOverlay, setBlockingOverlay] = useState<Partial<Record<PreferredAi, boolean>>>({});

  const patchLoad = useCallback(
    (provider: PreferredAi, patch: Partial<ProviderLoadState[PreferredAi]>) => {
      onLoadByProviderChange((prev) => ({
        ...prev,
        [provider]: { ...prev[provider], ...patch },
      }));
    },
    [onLoadByProviderChange],
  );

  const settleProvider = useCallback(
    (provider: PreferredAi, reason: string, extra?: Record<string, unknown>) => {
      inFlightRef.current[provider] = false;
      settledRef.current[provider] = true;
      setBlockingOverlay((prev) => ({ ...prev, [provider]: false }));
      patchLoad(provider, { loading: false, error: null });
      logHubWebView("settle", { provider, reason, ...extra });
    },
    [patchLoad],
  );

  const lastRemountEpochRef = useRef<Partial<Record<PreferredAi, number>>>({});
  useEffect(() => {
    if (Object.keys(sources).length === 0) {
      settledRef.current = {};
      inFlightRef.current = {};
      setBlockingOverlay({});
    }
  }, [sources]);

  useEffect(() => {
    for (const provider of PROVIDERS) {
      const epoch = remountEpoch[provider] ?? 0;
      const prev = lastRemountEpochRef.current[provider] ?? 0;
      if (epoch > prev) {
        settledRef.current[provider] = false;
        lastRemountEpochRef.current[provider] = epoch;
        logHubWebView("remountEpoch", { provider, epoch });
      }
    }
  }, [remountEpoch]);

  useEffect(() => {
    logHubWebView("activeProvider", { activeProvider });
    if (!activeProvider) return;
    if (inFlightRef.current[activeProvider] && !settledRef.current[activeProvider]) {
      setBlockingOverlay((prev) => ({ ...prev, [activeProvider]: true }));
      logHubWebView("blockingOverlayOnTabSelect", { provider: activeProvider });
    }
  }, [activeProvider]);

  const guideActive = guide?.active ?? null;
  const runAssistant = useCallback(() => {
    if (!activeProvider || !settledRef.current[activeProvider]) return;
    const web = webRefs.current[activeProvider];
    const pageUrl = pageUrlRef.current[activeProvider] ?? "";
    if (fillJob && canFillPage(activeProvider, pageUrl)) {
      web?.injectJavaScript(fillScript(activeProvider, fillJob));
    }
    if (!canGuidePage(activeProvider, pageUrl, MCP_URL)) return;
    web?.injectJavaScript(
      guideScript(guideActive === null ? null : { provider: activeProvider, url: MCP_URL, active: guideActive }),
    );
  }, [activeProvider, fillJob, guideActive]);

  useEffect(() => {
    runAssistant();
  }, [runAssistant]);

  const handledConfirmsRef = useRef(linkConfirms);
  useEffect(() => {
    if (linkConfirms === handledConfirmsRef.current) return;
    handledConfirmsRef.current = linkConfirms;
    if (!activeProvider || !canGuidePage(activeProvider, pageUrlRef.current[activeProvider] ?? "", MCP_URL)) return;
    webRefs.current[activeProvider]?.injectJavaScript(confirmScript());
  }, [activeProvider, linkConfirms]);

  const onPageMessage = useCallback(
    (provider: PreferredAi, event: WebViewMessageEvent) => {
      if (!canGuidePage(provider, event.nativeEvent.url, MCP_URL)) return;
      const message = parsePageMessage(event.nativeEvent.data);
      if (message?.type === "viamx-fill") onFillResult(provider, message.id, message.ok);
      if (message?.type === "viamx-step") onSetupStep(provider, message.step);
    },
    [onFillResult, onSetupStep],
  );

  const askedRef = useRef(new Set<string>());
  const providerPageRef = useRef<Partial<Record<PreferredAi, string>>>({});
  /** One tap instead of signing in to Via-MX again inside the provider's sign-in page. */
  const offerApproval = useCallback(async (provider: PreferredAi, url: string, expected: boolean) => {
    const fields = parseApprovalRequest(url, provider, new URL(webAppOrigin()).origin);
    // A link from a chat must not raise the prompt: only the connector setup the user is in may.
    if (!fields || !expected || askedRef.current.has(fields.code_challenge)) return;
    askedRef.current.add(fields.code_challenge);
    const name = PROVIDER_NAMES[provider];
    const allow = async () => {
      try {
        const { redirectUrl } = await approveConnector(fields);
        if (!isProviderCallback(redirectUrl, provider)) throw new Error("Unexpected address.");
        webRefs.current[provider]?.injectJavaScript(`location.replace(${JSON.stringify(redirectUrl)});true;`);
      } catch {
        Alert.alert("Could not connect", "Sign in on the page to finish connecting.");
      }
    };
    const { data } = await getSupabase().auth.getSession();
    Alert.alert(
      `Connect ${name} to your maps?`,
      `Signed in as ${data.session?.user.email ?? "your Via-MX account"}. ${name} will be able to view and create maps, add places, update itineraries and mark places visited.`,
      [
        { text: "Cancel", style: "cancel" },
        { text: "Allow", onPress: () => void allow() },
      ],
    );
  }, []);

  const makeNavChange = useCallback(
    (provider: PreferredAi) => (nav: WebViewNavigation) => {
      if (shouldHideEmbeddedOAuthButtons(nav.url)) {
        webRefs.current[provider]?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
      }
      pageUrlRef.current[provider] = nav.url;
      // Via-MX's own pages are skipped, so this stays "the provider page the user came from".
      if (!nav.url.startsWith(`${new URL(webAppOrigin()).origin}/`)) providerPageRef.current[provider] = nav.url;
      const from = providerPageRef.current[provider] ?? "";
      void offerApproval(provider, nav.url, provider === activeProvider && isConnectorSettingsPage(from, provider));
      onUrlChange(provider, nav.url);
      if (isPersistableConversationUrl(nav.url) && providerFromUrl(nav.url) === provider) {
        void rememberConversationUrl(mapId, nav.url);
      }
      logHubWebView("nav", {
        provider,
        loading: nav.loading,
        url: nav.url?.slice(0, 80),
        title: nav.title?.slice(0, 40),
      });
      if (isCloudflareChallengePage(nav.url, nav.title) || !nav.loading) {
        settleProvider(provider, "nav");
      }
    },
    [activeProvider, mapId, offerApproval, onUrlChange, settleProvider],
  );

  const activeLoad = activeProvider ? loadByProvider[activeProvider] : null;
  const activeUri = activeProvider ? sources[activeProvider] : undefined;
  const showBlocking =
    activeProvider != null &&
    Boolean(activeUri) &&
    !activeLoad?.error &&
    blockingOverlay[activeProvider] === true;

  return (
    <View
      style={[styles.webSlot, { height: bodyHeight }]}
      collapsable={false}
      removeClippedSubviews={false}
    >
      {activeProvider != null && !activeUri ? (
        <View style={styles.feedback}>
          <ActivityIndicator color="#E54877" size="large" />
          <Text style={[styles.loadingLabel, { color: theme.muted }]}>Preparing…</Text>
        </View>
      ) : null}
      {activeProvider != null && activeLoad?.error ? (
        <View style={styles.feedback}>
          <Text style={[styles.feedbackTitle, { color: theme.text }]}>Could not open this page</Text>
          <Text style={[styles.feedbackBody, { color: theme.muted }]}>{activeLoad.error}</Text>
        </View>
      ) : null}
      {showBlocking ? (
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
        const webViewKey = `${provider}@${epoch}`;
        const layerZ = isActive ? 2 : 1;
        return (
          <ProviderWebViewLayer
            key={webViewKey}
            webViewKey={webViewKey}
            provider={provider}
            uri={uri}
            isActive={isActive}
            bodyHeight={bodyHeight}
            layerZ={layerZ}
            hideOAuth={hideOAuth}
            oauthInjection={oauthInjection}
            webRefs={webRefs}
            inFlightRef={inFlightRef}
            settledRef={settledRef}
            onLoadStart={() => {
              inFlightRef.current[provider] = true;
              logHubWebView("loadStart", { provider, uri: uri.slice(0, 80), isActive });
              if (isActive && !settledRef.current[provider]) {
                setBlockingOverlay((prev) => ({ ...prev, [provider]: true }));
                patchLoad(provider, { loading: true, error: null });
              }
            }}
            onLoadProgress={(progress) => {
              if (progress >= PROGRESS_CLEAR) {
                settleProvider(provider, "progress", { progress });
              }
            }}
            onLoadEnd={() => {
              logHubWebView("loadEnd", { provider, isActive });
              settleProvider(provider, "loadEnd");
              if (hideOAuth) {
                webRefs.current[provider]?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
              }
              if (isActive) runAssistant();
            }}
            onMessage={(event) => onPageMessage(provider, event)}
            onNavChange={makeNavChange(provider)}
            onError={(event: WebViewErrorEvent) => {
              inFlightRef.current[provider] = false;
              setBlockingOverlay((prev) => ({ ...prev, [provider]: false }));
              patchLoad(provider, {
                loading: false,
                error: event.nativeEvent.description || "The page failed to load in the in-app browser.",
              });
              logHubWebView("error", { provider, description: event.nativeEvent.description });
            }}
            onHttpError={(event: WebViewHttpErrorEvent) => {
              const { statusCode, url: failedUrl } = event.nativeEvent;
              if (statusCode < 400) return;
              if (isTransientClaudeHttpError(statusCode, failedUrl ?? uri)) {
                logHubWebView("httpIgnored", { provider, statusCode });
                return;
              }
              if (!inFlightRef.current[provider]) return;
              setBlockingOverlay((prev) => ({ ...prev, [provider]: false }));
              patchLoad(provider, {
                loading: false,
                error: `Server returned HTTP ${statusCode}. Try again later.`,
              });
              logHubWebView("httpError", { provider, statusCode });
            }}
          />
        );
      })}
    </View>
  );
}

function ProviderWebViewLayer({
  webViewKey,
  provider,
  uri,
  isActive,
  bodyHeight,
  layerZ,
  hideOAuth,
  oauthInjection,
  webRefs,
  inFlightRef,
  settledRef,
  onLoadStart,
  onLoadProgress,
  onLoadEnd,
  onNavChange,
  onMessage,
  onError,
  onHttpError,
}: {
  webViewKey: string;
  provider: PreferredAi;
  uri: string;
  isActive: boolean;
  bodyHeight: number;
  layerZ: number;
  hideOAuth: boolean;
  oauthInjection: string | undefined;
  webRefs: MutableRefObject<Partial<Record<PreferredAi, InstanceType<typeof WebView>>>>;
  inFlightRef: MutableRefObject<Partial<Record<PreferredAi, boolean>>>;
  settledRef: MutableRefObject<Partial<Record<PreferredAi, boolean>>>;
  onLoadStart: () => void;
  onLoadProgress: (progress: number) => void;
  onLoadEnd: () => void;
  onNavChange: (nav: WebViewNavigation) => void;
  onMessage: (event: WebViewMessageEvent) => void;
  onError: (event: WebViewErrorEvent) => void;
  onHttpError: (event: WebViewHttpErrorEvent) => void;
}) {
  useEffect(() => {
    logHubWebView("webviewMount", { provider, webViewKey, uri: uri.slice(0, 80) });
    return () => {
      logHubWebView("webviewUnmount", { provider, webViewKey });
      inFlightRef.current[provider] = false;
    };
  }, [provider, webViewKey, uri, inFlightRef]);

  return (
    <View
      collapsable={false}
      removeClippedSubviews={false}
      style={[styles.layer, { height: bodyHeight, zIndex: layerZ }]}
      pointerEvents={isActive ? "auto" : "none"}
      accessibilityElementsHidden={!isActive}
      importantForAccessibility={isActive ? "auto" : "no-hide-descendants"}
    >
      <WebView
        ref={(ref) => {
          if (ref) webRefs.current[provider] = ref;
        }}
        source={{ uri }}
        style={{ height: bodyHeight, width: "100%" }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        setSupportMultipleWindows={false}
        nestedScrollEnabled
        cacheEnabled
        startInLoadingState={false}
        injectedJavaScriptBeforeContentLoaded={NO_PASSKEYS_SCRIPT + (oauthInjection ?? "")}
        injectedJavaScript={oauthInjection ?? ""}
        onLoadStart={onLoadStart}
        onLoadProgress={({ nativeEvent }) => onLoadProgress(nativeEvent.progress)}
        onLoadEnd={onLoadEnd}
        onNavigationStateChange={onNavChange}
        onMessage={onMessage}
        onError={onError}
        onHttpError={onHttpError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  webSlot: { width: "100%", backgroundColor: "#fff", overflow: "hidden" },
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
  feedbackTitle: { fontSize: 16, fontFamily: "PixelifySans_600SemiBold", textAlign: "center" },
  feedbackBody: { fontSize: 14, fontFamily: "PixelifySans_400Regular", textAlign: "center", lineHeight: 20 },
  loadingLabel: { fontSize: 14, fontFamily: "PixelifySans_400Regular" },
});