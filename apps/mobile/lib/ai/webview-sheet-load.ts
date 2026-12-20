import { useCallback, useMemo, useRef, useState } from "react";
import type { WebViewHttpErrorEvent, WebViewErrorEvent } from "react-native-webview/lib/WebViewTypes";

/**
 * Android WebView fires onHttpError for the main document even when the page still
 * finishes loading (e.g. Grok sign-in at accounts.x.ai returning an intermediate 503).
 * Treat onLoadEnd as success for showing the WebView; reserve the overlay for onError
 * or HTTP failures that arrive before the load cycle completes.
 */
export function useWebViewSheetLoadState() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const inFlightRef = useRef(false);

  const reset = useCallback(() => {
    inFlightRef.current = true;
    setLoading(true);
    setLoadError(null);
  }, []);

  const onLoadStart = useCallback(() => {
    inFlightRef.current = true;
    setLoading(true);
    setLoadError(null);
  }, []);

  const onLoadEnd = useCallback(() => {
    inFlightRef.current = false;
    setLoading(false);
    setLoadError(null);
  }, []);

  const onError = useCallback((event: WebViewErrorEvent) => {
    inFlightRef.current = false;
    setLoading(false);
    setLoadError(event.nativeEvent.description || "The page failed to load in the in-app browser.");
  }, []);

  const onHttpError = useCallback((event: WebViewHttpErrorEvent) => {
    const { statusCode } = event.nativeEvent;
    if (statusCode < 400) return;
    if (!inFlightRef.current) return;
    setLoading(false);
    setLoadError(`Server returned HTTP ${statusCode}. Try again later.`);
  }, []);

  return useMemo(
    () => ({
      loading,
      loadError,
      reset,
      webViewHandlers: { onLoadStart, onLoadEnd, onError, onHttpError },
    }),
    [loadError, loading, onError, onHttpError, onLoadEnd, onLoadStart, reset],
  );
}