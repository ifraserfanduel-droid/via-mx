"use client";

import { createBrowserClient } from "@supabase/ssr";

export function subscribeMapChanges(mapId: string, onChange: () => void): () => void {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return () => undefined;
  try {
    const client = createBrowserClient(url, key);
    const channel = client
      .channel(`via-mx-map-${mapId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "places", filter: `map_id=eq.${mapId}` }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "lists", filter: `map_id=eq.${mapId}` }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "map_member_locations", filter: `map_id=eq.${mapId}` }, onChange)
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  } catch {
    return () => undefined;
  }
}
