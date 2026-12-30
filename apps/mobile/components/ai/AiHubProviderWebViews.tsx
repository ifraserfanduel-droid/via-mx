import { PREFERRED_AIS, type PreferredAi } from "@via-mx/shared/ai/launch";
import { providerFromUrl, isPersistableConversationUrl } from "@via-mx/shared/ai/conversation-url";
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import WebView from "react-native-webview";
import type { WebViewHttpErrorEvent, WebViewErrorEvent, WebViewMessageEvent } from "react-native-webview/lib/WebViewTypes";
import type { WebViewNavigation } from "react-native-webview";

import { isProviderCallback } from "@via-mx/shared/ai/connector-callbacks";
import { parseApprovalRequest } from "@/lib/ai/connector-approval";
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
  loginEmail,
  NO_PASSKEYS_SCRIPT,
  parsePageMessage,
  REVEAL_FIELD_SCRIPT,
  type FillJob,
  type SetupStep,
} from "@/lib/ai/page-assistant";
import { rememberConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { MCP_URL, webAppOrigin } from "@/lib/env-web";
import { getSupabase } from "@/lib/supabase";
import { approveConnector } from "@/lib/web-api";
import { isOutsideLink, openOutside } from "@/lib/ai/outside-links";
import { ANY_ORIGIN, staysInWebView } from "@/lib/ai/stays-in-web-view";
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
  typing,
  sources,
  loadByProvider,
  onLoadByProviderChange,
  remountEpoch,
  fillJob,
  onFillResult,
  guide,
  linkConfirms,
  preloadProvider,
  onSetupStep,
  onUrlChange,
  onApproved,
  onSetupNeeded,
}: {
  mapId: string;
  activeProvider: PreferredAi | null;
  bodyHeight: number;
  /** The keyboard is open. */
  typing: boolean;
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
  guide: { active: boolean; connected: boolean } | null;
  /** Goes up each time the user confirms the filled-in connector link. */
  linkConfirms: number;
  /** Loaded in the background so a search reaches it quickly. */
  preloadProvider: PreferredAi;
  onSetupStep: (provider: PreferredAi, step: SetupStep) => void;
  onUrlChange: (provider: PreferredAi, url: string) => void;
  /** The user allowed access and the provider is finishing the connection. */
  onApproved: (provider: PreferredAi) => void;
  /** The provider asked to connect outside the guided setup. */
  onSetupNeeded: (provider: PreferredAi) => void;
}) {
  const theme = useTheme();
  const webRefs = useRef<Partial<Record<PreferredAi, InstanceType<typeof WebView>>>>({});
  const inFlightRef = useRef<Partial<Record<PreferredAi, boolean>>>({});
  const settledRef = useRef<Partial<Record<PreferredAi, boolean>>>({});
  const pageUrlRef = useRef<Partial<Record<PreferredAi, string>>>({});
  const [blockingOverlay, setBlockingOverlay] = useState<Partial<Record<PreferredAi, boolean>>>({});
  // Only load the sites in use: the one searches go to, plus any tab the user has opened.
  const [opened, setOpened] = useState<Partial<Record<PreferredAi, boolean>>>({});
  if (activeProvider && !opened[activeProvider]) setOpened({ ...opened, [activeProvider]: true });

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
  const guideConnected = guide?.connected ?? false;
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    void getSupabase()
      .auth.getSession()
      .then(({ data }) => setEmail(loginEmail(data.session?.user.email)));
  }, [guideActive]);
  const runAssistant = useCallback(() => {
    if (!activeProvider || !settledRef.current[activeProvider]) return;
    const web = webRefs.current[activeProvider];
    const pageUrl = pageUrlRef.current[activeProvider] ?? "";
    if (fillJob && canFillPage(activeProvider, pageUrl)) {
      web?.injectJavaScript(fillScript(activeProvider, fillJob));
    }
    if (!canGuidePage(activeProvider, pageUrl, MCP_URL)) return;
    web?.injectJavaScript(
      guideScript(guideActive === null ? null : { provider: activeProvider, url: MCP_URL, active: guideActive, connected: guideConnected, email }),
    );
  }, [activeProvider, email, fillJob, guideActive, guideConnected]);

  useEffect(() => {
    runAssistant();
  }, [runAssistant]);

  // The page has just shrunk to fit above the keyboard, which can leave the field out of sight.
  useEffect(() => {
    if (typing && activeProvider) webRefs.current[activeProvider]?.injectJavaScript(REVEAL_FIELD_SCRIPT);
  }, [activeProvider, bodyHeight, typing]);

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
  /**
   * One tap instead of signing in to Via-MX again inside the provider's page. Returns true when the request was
   * taken over. Access is only offered during the setup the user started, so a link in a chat cannot raise it.
   */
  const takeOverApproval = useCallback((provider: PreferredAi, url: string): boolean => {
    if (provider !== activeProvider) return false;
    const origin = new URL(webAppOrigin()).origin;
    const fields = parseApprovalRequest(url, provider, origin);
    if (!fields) return false;
    if (askedRef.current.has(fields.code_challenge)) return true;
    askedRef.current.add(fields.code_challenge);
    const name = PROVIDER_NAMES[provider];
    const release = () => {
      askedRef.current.delete(fields.code_challenge);
      // Android can start loading before we answer, so step back off our own page.
      if (pageUrlRef.current[provider]?.startsWith(`${origin}/`)) webRefs.current[provider]?.goBack();
    };
    if (!guideActive) {
      Alert.alert(
        `${name} wants to connect`,
        `If you asked ${name} to connect to Via-MX, start the setup and connect from there. Otherwise, ignore this.`,
        [
          { text: "Ignore", style: "cancel", onPress: release },
          { text: "Start setup", onPress: () => { release(); onSetupNeeded(provider); } },
        ],
      );
      return true;
    }
    const allow = async () => {
      try {
        const { redirectUrl } = await approveConnector(fields);
        if (!isProviderCallback(redirectUrl, provider)) throw new Error("Unexpected address.");
        webRefs.current[provider]?.injectJavaScript(`location.replace(${JSON.stringify(redirectUrl)});true;`);
        onApproved(provider);
      } catch {
        release();
        Alert.alert("Could not connect", `Tap Connect in ${name} to try again.`);
      }
    };
    void getSupabase().auth.getSession().then(({ data }) => {
      Alert.alert(
        `Connect ${name} to your maps?`,
        `Signed in as ${data.session?.user.email ?? "your Via-MX account"}. ${name} will be able to view and create maps, add places, update itineraries and mark places visited.`,
        [
          { text: "Cancel", style: "cancel", onPress: release },
          { text: "Allow", onPress: () => void allow() },
        ],
      );
    });
    return true;
  }, [activeProvider, guideActive, onApproved, onSetupNeeded]);

  /** Sends a tapped link to the phone's browser. A page loading in the background cannot open it. */
  const sendOutside = useCallback(
    (provider: PreferredAi, url: string): boolean => {
      if (!isOutsideLink(url)) return false;
      if (provider === activeProvider) openOutside(url);
      return true;
    },
    [activeProvider],
  );

  const steppedBackRef = useRef<Partial<Record<PreferredAi, string>>>({});
  const makeNavChange = useCallback(
    (provider: PreferredAi) => (nav: WebViewNavigation) => {
      // Android can start loading before shouldLoad answers, so step back off the outside page.
      if (/^https?:/i.test(nav.url) && sendOutside(provider, nav.url)) {
        if (steppedBackRef.current[provider] === nav.url) return;
        steppedBackRef.current[provider] = nav.url;
        webRefs.current[provider]?.stopLoading();
        webRefs.current[provider]?.goBack();
        return;
      }
      steppedBackRef.current[provider] = undefined;
      if (shouldHideEmbeddedOAuthButtons(nav.url)) {
        webRefs.current[provider]?.injectJavaScript(HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT);
      }
      pageUrlRef.current[provider] = nav.url;
      takeOverApproval(provider, nav.url);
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
    [mapId, onUrlChange, sendOutside, settleProvider, takeOverApproval],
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
        if (!uri || !(opened[provider] || provider === preloadProvider)) return null;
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
                // Chat pages keep loading long after the message box appears, so start typing now.
                if (isActive) runAssistant();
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
            shouldLoad={(url) => !sendOutside(provider, url) && !takeOverApproval(provider, url)}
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
  shouldLoad,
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
  shouldLoad: (url: string) => boolean;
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
        // The WebView hands any address outside this list to the phone, which opens the AI's own
        // app over Via-MX. Accept every address here so the check below can refuse those instead.
        originWhitelist={ANY_ORIGIN}
        onShouldStartLoadWithRequest={(load) =>
          staysInWebView(load.url) && (load.isTopFrame === false || shouldLoad(load.url))
        }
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
  feedbackBody: { fontSize: 14, fontFamily: "System", textAlign: "center", lineHeight: 20 },
  loadingLabel: { fontSize: 14, fontFamily: "System" },
});