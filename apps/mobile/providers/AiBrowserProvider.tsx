import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

import { AiHubSheet } from "@/components/ai/AiHubSheet";
import { AiInAppBrowserSheet } from "@/components/ai/AiInAppBrowserSheet";
import type { AiHubOpenRequest } from "@/lib/ai/ai-hub-portal";
import {
  notifyAndroidAiBrowserOpen,
  setAndroidAiInAppBrowserOpener,
  setAndroidAiInAppBrowserRequestClose,
  setAndroidAiBrowserOpenListener,
} from "@/lib/ai/android-ai-browser-portal";
import { dismissAndroidAiHubSheet, setAndroidAiHubDismiss, setAndroidAiHubOpener } from "@/lib/ai/ai-hub-portal";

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
  const [hubRequest, setHubRequest] = useState<AiHubOpenRequest | null>(null);
  const hubRequestRef = useRef<AiHubOpenRequest | null>(null);
  hubRequestRef.current = hubRequest;
  const resolveRef = useRef<((result: WebBrowser.WebBrowserResult) => void) | null>(null);

  const settle = useCallback((type: WebBrowser.WebBrowserResultType) => {
    resolveRef.current?.({ type });
    resolveRef.current = null;
    setUrl(null);
    setHubRequest(null);
    notifyAndroidAiBrowserOpen(false);
  }, []);

  useEffect(() => {
    if (Platform.OS !== "android") return;

    setAndroidAiInAppBrowserOpener((targetUrl) => {
      return new Promise<WebBrowser.WebBrowserResult>((resolve) => {
        resolveRef.current = resolve;
        setHubRequest(null);
        setUrl(targetUrl);
        notifyAndroidAiBrowserOpen(true);
      });
    });

    setAndroidAiHubOpener((request) => {
      return new Promise<WebBrowser.WebBrowserResult>((resolve) => {
        resolveRef.current = resolve;
        setUrl(null);
        setHubRequest(request);
        notifyAndroidAiBrowserOpen(true);
      });
    });

    setAndroidAiInAppBrowserRequestClose(() => {
      if (hubRequestRef.current) {
        dismissAndroidAiHubSheet();
        return;
      }
      settle(WebBrowser.WebBrowserResultType.CANCEL);
    });

    return () => {
      setAndroidAiInAppBrowserOpener(null);
      setAndroidAiHubOpener(null);
      setAndroidAiInAppBrowserRequestClose(null);
      setAndroidAiHubDismiss(null);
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
      {Platform.OS === "android" ? (
        <>
          <AiInAppBrowserSheet url={url} onClose={onSheetClose} />
          <AiHubSheet request={hubRequest} onClose={onSheetClose} />
        </>
      ) : null}
    </>
  );
}