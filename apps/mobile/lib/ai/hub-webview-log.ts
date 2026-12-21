/** Filter emulator/device logs: `adb logcat | grep ViaMxAiHub` */
export const HUB_WEBVIEW_LOG_TAG = "ViaMxAiHub";

export function logHubWebView(event: string, detail?: Record<string, unknown>): void {
  if (detail && Object.keys(detail).length > 0) {
    console.log(`[${HUB_WEBVIEW_LOG_TAG}] ${event}`, detail);
    return;
  }
  console.log(`[${HUB_WEBVIEW_LOG_TAG}] ${event}`);
}