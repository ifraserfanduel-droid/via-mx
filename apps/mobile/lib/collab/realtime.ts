import { getSupabase } from "@/lib/supabase";

export function subscribeMapChanges(mapId: string, onChange: () => void): () => void {
  try {
    const client = getSupabase();
    const channel = client
      .channel(`via-mx-map-${mapId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "places", filter: `map_id=eq.${mapId}` }, onChange)
      .on("postgres_changes", { event: "*", schema: "public", table: "lists", filter: `map_id=eq.${mapId}` }, onChange)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "map_member_locations", filter: `map_id=eq.${mapId}` },
        onChange,
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "map_members", filter: `map_id=eq.${mapId}` }, onChange)
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  } catch {
    return () => undefined;
  }
}