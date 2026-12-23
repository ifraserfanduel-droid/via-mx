import type * as WebBrowser from "expo-web-browser";

import { createLiveHandlers } from "@/lib/ai/live-handlers";

export type AndroidAiBrowserOpener = (url: string) => Promise<WebBrowser.WebBrowserResult>;

const openers = createLiveHandlers<AndroidAiBrowserOpener>();

export const setAndroidAiInAppBrowserOpener = openers.register;
export const getAndroidAiInAppBrowserOpener = openers.current;

/** Used by Android hardware back on home — closes the in-app AI browser when open. */
let openStateListener: ((open: boolean) => void) | null = null;

export function setAndroidAiBrowserOpenListener(listener: ((open: boolean) => void) | null): void {
  openStateListener = listener;
}

export function notifyAndroidAiBrowserOpen(open: boolean): void {
  openStateListener?.(open);
}

const closeRequests = createLiveHandlers<() => void>();

export const setAndroidAiInAppBrowserRequestClose = closeRequests.register;

export function closeAndroidAiInAppBrowser(): void {
  closeRequests.current()?.();
}