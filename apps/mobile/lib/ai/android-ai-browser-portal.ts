import type * as WebBrowser from "expo-web-browser";

export type AndroidAiBrowserOpener = (url: string) => Promise<WebBrowser.WebBrowserResult>;

let opener: AndroidAiBrowserOpener | null = null;

export function setAndroidAiInAppBrowserOpener(next: AndroidAiBrowserOpener | null): void {
  opener = next;
}

export function getAndroidAiInAppBrowserOpener(): AndroidAiBrowserOpener | null {
  return opener;
}

/** Used by Android hardware back on home — closes the in-app AI browser when open. */
let openStateListener: ((open: boolean) => void) | null = null;

export function setAndroidAiBrowserOpenListener(listener: ((open: boolean) => void) | null): void {
  openStateListener = listener;
}

export function notifyAndroidAiBrowserOpen(open: boolean): void {
  openStateListener?.(open);
}

let requestClose: (() => void) | null = null;

export function setAndroidAiInAppBrowserRequestClose(handler: (() => void) | null): void {
  requestClose = handler;
}

export function closeAndroidAiInAppBrowser(): void {
  requestClose?.();
}