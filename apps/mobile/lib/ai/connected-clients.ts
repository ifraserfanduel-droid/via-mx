import type { PreferredAi } from "@via-mx/shared/domain/types";

/** Names the assistants register under. Claude Code is a separate app with its own connection. */
const CLIENT_NAME: Record<PreferredAi, RegExp> = {
  claude: /^(?!.*\bcode\b).*(claude|anthropic)/i,
  chatgpt: /chatgpt|openai/i,
  grok: /grok|\bx\.?ai\b/i,
  gemini: /gemini|google/i,
};

/** When each connected assistant was last given access. */
export type Connections = Partial<Record<PreferredAi, string>>;

export function latestConnections(
  clients: readonly { name: string; createdAt: string }[],
  providers: readonly PreferredAi[],
): Connections {
  const latest: Connections = {};
  for (const provider of providers) {
    const dates = clients.filter((client) => CLIENT_NAME[provider].test(client.name)).map((client) => client.createdAt);
    if (dates.length) latest[provider] = dates.sort()[dates.length - 1];
  }
  return latest;
}
