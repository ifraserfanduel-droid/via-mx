import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { AiInAppBrowserSheet } from "@/components/ai/AiInAppBrowserSheet";
import {
  notifyAndroidAiBrowserOpen,
  setAndroidAiInAppBrowserOpener,
  setAndroidAiInAppBrowserRequestClose,
  setAndroidAiBrowserOpenListener,
} from "@/lib/ai/android-ai-browser-portal";

export function useAndroidAiBrowserOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    setAndroidAiBrowserOpenListener(setOpen);
    return () => setAndroidAiBrowserOpenListener(null);
  }, []);
  return open;
}

export function AiBrowserProvider({ children }: { children: React.ReactNode }) {
  const [url, setUrl] = useState<string | null>(null);
  const resolveRef = useRef<((result: WebBrowser.WebBrowserResult) => void) | null>(null);

  const settle = useCallback((type: WebBrowser.WebBrowserResultType) => {
    resolveRef.current?.({ type });
    resolveRef.current = null;
    setUrl(null);
    notifyAndroidAiBrowserOpen(false);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    setAndroidAiInAppBrowserOpener((targetUrl) => {
      return new Promise<WebBrowser.WebBrowserResult>((resolve) => {
        resolveRef.current = resolve;
        setUrl(targetUrl);
        notifyAndroidAiBrowserOpen(true);
      });
    });
    setAndroidAiInAppBrowserRequestClose(() => {
      settle(WebBrowser.WebBrowserResultType.CANCEL);
    });

    return () => {
      setAndroidAiInAppBrowserOpener(null);
      setAndroidAiInAppBrowserRequestClose(null);
    };
  }, [settle]);

  const onSheetClose = useCallback(
    (result: "cancel" | "dismiss") => {
      settle(
        result === "cancel" ? WebBrowser.WebBrowserResultType.CANCEL : WebBrowser.WebBrowserResultType.DISMISS,
      );
    },
    [settle],
  );

  return (
    <>
      {children}
      {Platform.OS === "android" ? <AiInAppBrowserSheet url={url} onClose={onSheetClose} /> : null}
    </>
  );
}