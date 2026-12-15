import { CHATGPT_PLUGINS_URL } from "@/lib/ai/open-external";

export type AiPlatformId = "chatgpt" | "claude" | "grok" | "other";

export const PLATFORM_ORDER: AiPlatformId[] = ["chatgpt", "claude", "grok", "other"];

export const PLATFORM_LABEL: Record<AiPlatformId, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  grok: "Grok",
  other: "Other AI",
};

/**
 * Connect / settings entry points.
 * ChatGPT: Plugins is the documented place to add a custom MCP server (web).
 * The old `#settings/Connectors` hash no longer matches the create flow; AASA
 * only deep-links specific connector IDs, not "add custom connector".
 */
export const PLATFORM_CONNECT_URL: Record<AiPlatformId, string | null> = {
  chatgpt: CHATGPT_PLUGINS_URL,
  claude: "https://claude.ai/settings/connectors",
  grok: "https://grok.com",
  other: null,
};

/** Whether this platform can add a custom MCP connector in its mobile app. */
export const PLATFORM_CONNECT_MOBILE_SUPPORTED: Record<AiPlatformId, boolean> = {
  chatgpt: false, // OpenAI: custom MCP servers are web only
  claude: true,
  grok: true,
  other: true,
};

export const PLATFORM_CHAT_URL: Record<AiPlatformId, string | null> = {
  chatgpt: "https://chatgpt.com/",
  claude: "https://claude.ai/new",
  grok: "https://grok.com/",
  other: null,
};

export function guessPlatform(clientName: string): AiPlatformId | null {
  const name = clientName.toLowerCase();
  if (name.includes("claude")) return "claude";
  if (name.includes("chatgpt") || name.includes("openai")) return "chatgpt";
  if (name.includes("grok") || name.includes("xai")) return "grok";
  return null;
}

export function platformMatches(clientName: string, platform: AiPlatformId): boolean {
  const guessed = guessPlatform(clientName);
  if (platform === "other") return guessed === null;
  return guessed === platform;
}
