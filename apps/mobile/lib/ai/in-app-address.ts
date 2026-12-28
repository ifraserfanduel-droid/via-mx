/** The assistants' own sites, with their subdomains. */
const AI_SITES = ["claude.ai", "claude.com", "chatgpt.com", "openai.com", "grok.com", "x.ai"];

/** Pages an assistant sends people through to sign in or to pass a robot check. */
const SIGN_IN_HOSTS = [
  "appleid.apple.com",
  "account.apple.com",
  "idmsa.apple.com",
  "accounts.youtube.com",
  "login.microsoftonline.com",
  "login.microsoft.com",
  "login.live.com",
  "challenges.cloudflare.com",
];
const GOOGLE_SIGN_IN = /^accounts\.google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/;

/** X is also a social network, so only its sign-in pages count. */
const X_HOSTS = ["x.com", "api.x.com", "twitter.com", "api.twitter.com"];
const X_SIGN_IN_PATH = /^\/(?:i\/(?:oauth2|flow|jf)|oauth2?|login|account)(?:\/|$)/;

/**
 * True for the assistants, their sign-in pages, and Via-MX itself. Any other web address opens in the phone's
 * browser, so the app never becomes a way to browse the whole web.
 */
export function opensInApp(url: string, ownOrigins: readonly string[]): boolean {
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    return false;
  }
  if (address.protocol !== "https:" && address.protocol !== "http:") return true;
  if (ownOrigins.includes(address.origin)) return true;
  const host = address.hostname.toLowerCase().replace(/^www\./, "");
  if (AI_SITES.some((site) => host === site || host.endsWith(`.${site}`))) return true;
  if (SIGN_IN_HOSTS.includes(host) || GOOGLE_SIGN_IN.test(host)) return true;
  return X_HOSTS.includes(host) && X_SIGN_IN_PATH.test(address.pathname);
}
