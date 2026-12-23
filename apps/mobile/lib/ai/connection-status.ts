import { PREFERRED_AIS } from "@via-mx/shared/ai/launch";

import { latestConnections, type Connections } from "@/lib/ai/connected-clients";
import { getSupabase } from "@/lib/supabase";

/**
 * The assistants that currently hold access to the signed-in account, read from Via-MX itself.
 * Null when it cannot be checked. An expired access token still counts: the assistant renews it on next use.
 */
export async function fetchConnections(): Promise<Connections | null> {
  const { data, error } = await getSupabase()
    .from("oauth_tokens")
    .select("client_name, created_at")
    .is("revoked_at", null);
  if (error || !data) return null;
  return latestConnections(
    data.map((row) => ({ name: String(row.client_name ?? ""), createdAt: String(row.created_at) })),
    PREFERRED_AIS,
  );
}
