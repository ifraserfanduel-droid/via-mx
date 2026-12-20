import type { PreferredAi } from "@via-mx/shared/ai/launch";
import { isPersistableConversationUrl, isPrefilledLaunchUrl } from "@via-mx/shared/ai/conversation-url";

import { resolveConversationUrl } from "@/lib/ai/resolve-conversation-url";
import { PREFERRED_AIS } from "@via-mx/shared/ai/launch";

export async function prefetchHubConversationUrls(mapId: string): Promise<Record<PreferredAi, string>> {
  const entries = await Promise.all(
    PREFERRED_AIS.map(async (provider) => [provider, await resolveConversationUrl(mapId, provider)] as const),
  );
  return Object.fromEntries(entries) as Record<PreferredAi, string>;
}

export function pickConversationUrl(
  cached: string | undefined,
  resolved: string,
): string {
  if (cached && (isPersistableConversationUrl(cached) || isPrefilledLaunchUrl(cached))) return cached;
  return resolved;
}