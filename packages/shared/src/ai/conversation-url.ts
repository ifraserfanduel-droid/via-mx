import type { PreferredAi } from "../domain/types";

export function providerHomeUrl(provider: PreferredAi): string {
  if (provider === "claude") return "https://claude.ai/new";
  if (provider === "chatgpt") return "https://chatgpt.com/";
  if (provider === "gemini") return "https://gemini.google.com/app";
  return "https://grok.com/";
}

function normalizePath(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const path = parsed.pathname.replace(/\/+$/, "");
    return path ? `${host}${path}` : host;
  } catch {
    return "";
  }
}

/** In-app prefilled new chat (Via-MX search launch). */
export function isPrefilledLaunchUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has("q")) return false;
    return providerFromUrl(url) !== null;
  } catch {
    return false;
  }
}

/** Provider landing / new-chat URLs (not a resumed thread). */
export function isProviderEntryUrl(url: string, provider?: PreferredAi | null): boolean {
  const who = provider ?? providerFromUrl(url);
  if (!who) return false;
  const norm = normalizePath(url);
  if (who === "claude") {
    return norm === "claude.ai/new" || norm === "claude.ai" || norm === "claude.ai/chats";
  }
  if (who === "chatgpt") {
    return norm === "chatgpt.com" || norm === "chatgpt.com/" || norm === "auth.openai.com";
  }
  if (who === "grok") {
    return (
      norm === "grok.com" ||
      norm === "grok.com/" ||
      norm === "accounts.x.ai" ||
      norm.endsWith("accounts.x.ai/sign-in")
    );
  }
  if (who === "gemini") {
    return norm === "gemini.google.com" || norm === "gemini.google.com/app";
  }
  return false;
}

export function providerFromUrl(url: string): PreferredAi | null {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (host === "claude.ai" || host.endsWith(".claude.ai")) return "claude";
    if (host === "chatgpt.com" || host.endsWith(".chatgpt.com") || host === "auth.openai.com") return "chatgpt";
    if (host === "grok.com" || host.endsWith(".grok.com") || host === "accounts.x.ai" || host.endsWith(".x.ai")) {
      return "grok";
    }
    if (host === "gemini.google.com" || host.endsWith(".gemini.google.com")) return "gemini";
  } catch {
    return null;
  }
  return null;
}

/** True when the URL looks like an ongoing chat thread worth resuming. */
export function isPersistableConversationUrl(url: string): boolean {
  const provider = providerFromUrl(url);
  if (!provider) return false;
  try {
    const parsed = new URL(url);
    if (provider === "claude") {
      return /\/chat\/[0-9a-f-]{8,}/i.test(parsed.pathname);
    }
    if (provider === "chatgpt") {
      return /\/c\/[0-9a-f-]{8,}/i.test(parsed.pathname) || /\/g\/[a-z0-9-]+\/c\/[0-9a-f-]{8,}/i.test(parsed.pathname);
    }
    if (provider === "grok") {
      if (parsed.searchParams.has("conversationId")) return true;
      return /\/(?:c|chat)\/[0-9a-f-]{8,}/i.test(parsed.pathname) || /\/i\/grok/i.test(parsed.pathname);
    }
    if (provider === "gemini") {
      return /^\/app\/[a-z0-9_-]{8,}/i.test(parsed.pathname);
    }
  } catch {
    return false;
  }
  return false;
}