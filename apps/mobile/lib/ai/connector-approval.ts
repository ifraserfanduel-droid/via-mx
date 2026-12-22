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

/** Each provider's own connector settings. Approval is only offered when coming straight from one. */
const SETTINGS_PAGES: Partial<Record<PreferredAi, { host: string; path: RegExp; hash?: RegExp }>> = {
  claude: { host: "claude.ai", path: /^\/(settings|customize)\/connectors(\/|$)/ },
  chatgpt: { host: "chatgpt.com", path: /^\/(plugins|apps)(\/|$)/, hash: /^#settings\/(Connectors|Plugins)(\/|$)/i },
};

export function isConnectorSettingsPage(pageUrl: string, provider: PreferredAi): boolean {
  const settings = SETTINGS_PAGES[provider];
  if (!settings) return false;
  try {
    const { protocol, hostname, pathname, hash } = new URL(pageUrl);
    if (protocol !== "https:" || hostname.replace(/^www\./, "") !== settings.host) return false;
    return settings.path.test(pathname) || (pathname === "/" && settings.hash?.test(hash) === true);
  } catch {
    return false;
  }
}
