import { CHATGPT_PLUGINS_URL } from "@/lib/ai/open-external";

export type AiPlatformId = "chatgpt" | "claude" | "grok" | "gemini" | "other";

export const PLATFORM_ORDER: AiPlatformId[] = ["chatgpt", "claude", "grok", "gemini", "other"];

export const PLATFORM_LABEL: Record<AiPlatformId, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  grok: "Grok",
  gemini: "Gemini",
  other: "Other AI",
};

/**
 * Connect / settings entry points.
 * ChatGPT: Plugins is the documented place to add a custom MCP server (browser).
 * The ChatGPT *app* cannot add custom MCP; mobile Chrome / Safari can.
 */
export const PLATFORM_CONNECT_URL: Record<AiPlatformId, string | null> = {
  chatgpt: CHATGPT_PLUGINS_URL,
  claude: "https://claude.ai/settings/connectors",
  grok: "https://grok.com",
  gemini: "https://gemini.google.com/app",
  other: null,
};

/** True when the native mobile app can complete the connect flow. ChatGPT needs a browser. */
export const PLATFORM_CONNECT_IN_APP: Record<AiPlatformId, boolean> = {
  chatgpt: false,
  claude: true,
  grok: true,
  gemini: true,
  other: true,
};

export const PLATFORM_CHAT_URL: Record<AiPlatformId, string | null> = {
  chatgpt: "https://chatgpt.com/",
  claude: "https://claude.ai/new",
  grok: "https://grok.com/",
  gemini: "https://gemini.google.com/app",
  other: null,
};

export function guessPlatform(clientName: string): AiPlatformId | null {
  const name = clientName.toLowerCase();
  if (name.includes("claude")) return "claude";
  if (name.includes("chatgpt") || name.includes("openai")) return "chatgpt";
  if (name.includes("grok") || name.includes("xai")) return "grok";
  if (name.includes("gemini")) return "gemini";
  return null;
}

export function platformMatches(clientName: string, platform: AiPlatformId): boolean {
  const guessed = guessPlatform(clientName);
  if (platform === "other") return guessed === null;
  return guessed === platform;
}
