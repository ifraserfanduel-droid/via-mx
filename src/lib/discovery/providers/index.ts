import { scrapeCreatorsProvider } from "@/lib/discovery/providers/scrapecreators";
import type { DiscoveryProvider } from "@/lib/discovery/providers/types";

export type { DiscoveryProvider, DiscoveryProviderHit, DiscoverySearchQuery } from "@/lib/discovery/providers/types";

/** Registered Phase B providers. Only enabled ones with keys set are returned. */
export function listDiscoveryProviders(): DiscoveryProvider[] {
  return [scrapeCreatorsProvider()].filter((provider) => provider.enabled);
}

export function getDiscoveryProvider(id: string): DiscoveryProvider | null {
  return listDiscoveryProviders().find((provider) => provider.id === id) ?? null;
}
