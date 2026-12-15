import type { SupabaseClient } from "@supabase/supabase-js";

import { DomainError } from "@/lib/domain/errors";
import type { AtlasRepository } from "@/lib/domain/repository";
import type {
  NoteSourceLink,
  PlaceNoteRecord,
  PlaceSourceRecord,
  RouteLegRecord,
  SourceType,
  SourceVia,
} from "@/lib/domain/types";

type Row = Record<string, unknown>;

function fail(error: { message: string } | null): void {
  if (error) throw new DomainError("DATABASE", error.message);
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

const SOURCE_TYPES: SourceType[] = ["google", "x", "reddit", "instagram", "tiktok", "youtube", "blog", "friend", "ai_client"];
const VIAS: SourceVia[] = ["app", "paste_link", "mcp", "discovery", "import"];

function sourceFromRow(row: Row): PlaceSourceRecord {
  const type = text(row.source_type);
  const via = text(row.added_via);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    placeId: String(row.place_id),
    sourceType: SOURCE_TYPES.includes(type as SourceType) ? (type as SourceType) : "blog",
    url: text(row.url),
    canonicalUrl: text(row.canonical_url),
    externalId: text(row.external_id),
    authorName: text(row.author_name),
    authorHandle: text(row.author_handle),
    title: text(row.title),
    snippet: text(row.snippet),
    publishedAt: text(row.published_at),
    capturedAt: String(row.captured_at ?? row.created_at),
    addedBy: text(row.added_by),
    addedVia: VIAS.includes(via as SourceVia) ? (via as SourceVia) : "app",
    aiClientName: text(row.ai_client_name),
    metadata: row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata) ? (row.metadata as Record<string, unknown>) : {},
    createdAt: String(row.created_at),
  };
}

function noteFromRow(row: Row): PlaceNoteRecord {
  return {
    id: String(row.id),
    placeId: String(row.place_id),
    kind: row.kind === "research" ? "research" : "personal",
    body: String(row.body ?? ""),
    addedBy: text(row.added_by),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at ?? row.created_at),
  };
}

function legFromRow(row: Row): RouteLegRecord {
  const mode = text(row.travel_mode);
  return {
    id: String(row.id),
    mapId: String(row.map_id),
    originKey: String(row.origin_key),
    destKey: String(row.dest_key),
    travelMode: mode === "driving" || mode === "transit" || mode === "cycling" ? mode : "walking",
    durationS: typeof row.duration_s === "number" ? row.duration_s : 0,
    distanceM: typeof row.distance_m === "number" ? row.distance_m : 0,
    polyline: text(row.polyline),
    source: row.source === "estimate" ? "estimate" : "google",
    fetchedAt: String(row.fetched_at),
  };
}

export function supabasePlanStore(client: SupabaseClient): Pick<
  AtlasRepository,
  | "sourcesForMap"
  | "insertSource"
  | "deleteSource"
  | "notesForMap"
  | "insertNote"
  | "patchNote"
  | "noteLinksForMap"
  | "linkNoteSource"
  | "legsForMap"
  | "upsertLeg"
> {
  return {
    async sourcesForMap(mapId) {
      const { data, error } = await client.from("place_sources").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(sourceFromRow);
    },
    async insertSource(source) {
      const { error } = await client.from("place_sources").insert({
        id: source.id,
        map_id: source.mapId,
        place_id: source.placeId,
        source_type: source.sourceType,
        url: source.url,
        canonical_url: source.canonicalUrl,
        external_id: source.externalId,
        author_name: source.authorName,
        author_handle: source.authorHandle,
        title: source.title,
        snippet: source.snippet,
        published_at: source.publishedAt,
        captured_at: source.capturedAt,
        added_by: source.addedBy,
        added_via: source.addedVia,
        ai_client_name: source.aiClientName,
        metadata: source.metadata ?? {},
        created_at: source.createdAt,
      });
      if (error && /duplicate|unique/i.test(error.message)) return;
      fail(error);
    },
    async deleteSource(sourceId) {
      const { data, error } = await client.from("place_sources").delete().eq("id", sourceId).select("id");
      fail(error);
      return Array.isArray(data) && data.length > 0;
    },
    async notesForMap(mapId) {
      const places = await client.from("places").select("id").eq("map_id", mapId);
      fail(places.error);
      const ids = ((places.data ?? []) as Row[]).map((row) => String(row.id));
      if (ids.length === 0) return [];
      const { data, error } = await client.from("place_notes").select("*").in("place_id", ids);
      fail(error);
      return ((data ?? []) as Row[]).map(noteFromRow);
    },
    async insertNote(note) {
      const { error } = await client.from("place_notes").insert({
        id: note.id,
        place_id: note.placeId,
        kind: note.kind,
        body: note.body,
        added_by: note.addedBy,
        created_at: note.createdAt,
        updated_at: note.updatedAt,
      });
      fail(error);
    },
    async patchNote(noteId, patch) {
      const row: Row = {};
      if (patch.body != null) row.body = patch.body;
      if (patch.updatedAt) row.updated_at = patch.updatedAt;
      const { data, error } = await client.from("place_notes").update(row).eq("id", noteId).select("*").maybeSingle();
      fail(error);
      return data ? noteFromRow(data as Row) : null;
    },
    async noteLinksForMap(mapId) {
      const notes = await this.notesForMap(mapId);
      const ids = notes.map((note) => note.id);
      if (ids.length === 0) return [];
      const { data, error } = await client.from("note_sources").select("*").in("note_id", ids);
      fail(error);
      return ((data ?? []) as Row[]).map((row) => ({ noteId: String(row.note_id), sourceId: String(row.source_id) }));
    },
    async linkNoteSource(link: NoteSourceLink) {
      const { error } = await client.from("note_sources").insert({ note_id: link.noteId, source_id: link.sourceId });
      if (error && /duplicate|unique/i.test(error.message)) return;
      fail(error);
    },
    async legsForMap(mapId) {
      const { data, error } = await client.from("route_legs").select("*").eq("map_id", mapId);
      fail(error);
      return ((data ?? []) as Row[]).map(legFromRow);
    },
    async upsertLeg(leg) {
      const { error } = await client.from("route_legs").upsert(
        {
          id: leg.id,
          map_id: leg.mapId,
          origin_key: leg.originKey,
          dest_key: leg.destKey,
          travel_mode: leg.travelMode,
          duration_s: leg.durationS,
          distance_m: leg.distanceM,
          polyline: leg.polyline,
          source: leg.source,
          fetched_at: leg.fetchedAt,
        },
        { onConflict: "map_id,origin_key,dest_key,travel_mode" },
      );
      fail(error);
    },
  };
}
