import type { PreferredAi } from "../domain/types";

/**
 * The exact addresses each provider uses to receive a connector approval, for approvals made without
 * the web consent page. Providers not listed here, and any other address, use the web page.
 */
const CALLBACKS: Partial<Record<PreferredAi, { hosts: readonly string[]; path: RegExp }>> = {
  claude: { hosts: ["claude.ai", "claude.com"], path: /^\/api\/mcp\/auth_callback$/ },
  chatgpt: { hosts: ["chatgpt.com"], path: /^\/(connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]+)$/ },
};

export function isProviderCallback(url: string, provider: PreferredAi): boolean {
  const allowed = CALLBACKS[provider];
  if (!allowed) return false;
  try {
    const { protocol, hostname, port, username, password, pathname } = new URL(url);
    if (protocol !== "https:" || port || username || password) return false;
    return allowed.hosts.includes(hostname) && allowed.path.test(pathname);
  } catch {
    return false;
  }
}

export function isKnownConnectorCallback(url: string): boolean {
  return (Object.keys(CALLBACKS) as PreferredAi[]).some((provider) => isProviderCallback(url, provider));
}
