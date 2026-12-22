import type { PreferredAi } from "@via-mx/shared/domain/types";

import { isProviderCallback } from "@via-mx/shared/ai/connector-callbacks";

/**
 * The connector approval the in-app browser has landed on, if any: either the Via-MX consent page,
 * or the Via-MX sign-in page that will lead to it.
 */
export function parseApprovalRequest(
  pageUrl: string,
  provider: PreferredAi,
  appOrigin: string,
): Record<string, string> | null {
  try {
    let page = new URL(pageUrl);
    if (page.origin !== appOrigin) return null;
    if (page.pathname === "/login") {
      page = new URL(page.searchParams.get("next") ?? "", appOrigin);
      if (page.origin !== appOrigin) return null;
    }
    if (page.pathname !== "/oauth/authorize") return null;
    const fields: Record<string, string> = {};
    page.searchParams.forEach((value, key) => {
      fields[key] = value;
    });
    if (!fields.client_id || !fields.code_challenge) return null;
    return isProviderCallback(fields.redirect_uri ?? "", provider) ? fields : null;
  } catch {
    return null;
  }
}

/** True when the page before the approval was the provider's own connector settings. */
export function isConnectorSettingsPage(pageUrl: string): boolean {
  try {
    const { pathname, hash } = new URL(pageUrl);
    return /plugins|connectors?|connected/i.test(pathname + hash);
  } catch {
    return false;
  }
}
