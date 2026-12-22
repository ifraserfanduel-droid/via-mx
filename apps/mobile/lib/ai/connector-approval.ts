import type { PreferredAi } from "@via-mx/shared/domain/types";

/** Where each provider may receive the approval. Anything else goes through the web page instead. */
const CALLBACK_HOSTS: Record<PreferredAi, readonly string[]> = {
  claude: ["claude.ai", "claude.com"],
  chatgpt: ["chatgpt.com"],
  grok: ["grok.com"],
  gemini: ["gemini.google.com"],
};

export function isProviderCallback(url: string, provider: PreferredAi): boolean {
  try {
    const { protocol, hostname, username, password } = new URL(url);
    if (protocol !== "https:" || username || password) return false;
    return CALLBACK_HOSTS[provider].includes(hostname.replace(/^www\./, ""));
  } catch {
    return false;
  }
}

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
