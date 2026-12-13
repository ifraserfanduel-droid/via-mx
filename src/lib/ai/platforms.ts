export type AiPlatformId = "chatgpt" | "claude" | "grok" | "other";

export const PLATFORM_ORDER: AiPlatformId[] = ["chatgpt", "claude", "grok", "other"];

export const PLATFORM_LABEL: Record<AiPlatformId, string> = {
  chatgpt: "ChatGPT",
  claude: "Claude",
  grok: "Grok",
  other: "Other AI",
};

export const PLATFORM_CONNECT_URL: Record<AiPlatformId, string | null> = {
  chatgpt: "https://chatgpt.com/#settings/Connectors",
  claude: "https://claude.ai/settings/connectors",
  grok: "https://grok.com",
  other: null,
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
