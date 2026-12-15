import type { DiscoveryProvider, DiscoveryProviderHit, DiscoverySearchQuery } from "@/lib/discovery/providers/types";

/**
 * Phase B stub for ScrapeCreators. Enabled only when SCRAPECREATORS_API_KEY is set,
 * but this stub never makes paid HTTP calls — it returns [] so the seam compiles
 * and can be swapped for a real client later without changing MCP or tables.
 */
export function scrapeCreatorsProvider(): DiscoveryProvider {
  const key = (process.env.SCRAPECREATORS_API_KEY ?? "").trim();
  return {
    id: "scrapecreators",
    enabled: Boolean(key),
    async search(query: DiscoverySearchQuery): Promise<DiscoveryProviderHit[]> {
      void query;
      if (!key) return [];
      // Intentionally no network: keep Phase B off until Ian enables paid calls.
      return [];
    },
  };
}
