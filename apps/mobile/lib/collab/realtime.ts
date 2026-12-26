import { getSupabase } from "@/lib/supabase";

/** Calls `onChange` for each change, and after a reconnect, because changes made while offline are not replayed. */
export function subscribeMapChanges(mapId: string, onChange: () => void): () => void {
  try {
    const client = getSupabase();
    let joined = false;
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
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (joined) onChange();
        joined = true;
      });
    return () => {
      void client.removeChannel(channel);
    };
  } catch {
    return () => undefined;
  }
}