import "server-only";

import type { Actor } from "@/lib/auth/context";
import { withoutCompany } from "@via-mx/shared/ai/via-mx-ask";
import type { SearchEvent } from "@via-mx/shared/domain/searches";
import { withDemoDb } from "@/lib/demo/file-repo";
import { DomainError } from "@/lib/domain/errors";
import { isSupabaseConfigured } from "@/lib/env";
import type { AiEventJson, PreferredAi } from "@/lib/ai/launch";
import { isPreferredAi } from "@/lib/ai/launch";
import { createAdminClient } from "@/lib/supabase/admin";

export const AI_HISTORY_MIGRATION = "supabase/migrations/20261213140000_ai_assistant_history.sql";

export type { AiEventJson };

interface StoredEvent {
  id: string;
  userId: string;
  mapId: string | null;
  kind: "prompt_launched" | "mcp_action";
  provider: string;
  summary: string;
  promptText: string | null;
  toolName: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

function toJson(event: StoredEvent): AiEventJson {
  return {
    id: event.id,
    map_id: event.mapId,
    kind: event.kind,
    provider: event.provider,
    summary: event.summary,
    prompt_text: event.promptText,
    tool_name: event.toolName,
    created_at: event.createdAt,
  };
}

function missingHistory(error: { message?: string } | null): boolean {
  const message = error?.message?.toLowerCase() ?? "";
  return message.includes("ai_events") || message.includes("ai_thread_url") || message.includes("preferred_ai");
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export function parsePreferredAi(value: unknown): PreferredAi | null {
  if (value == null || value === "") return null;
  if (typeof value === "string" && isPreferredAi(value)) return value;
  throw new DomainError("INVALID", "Choose Claude, ChatGPT, or Grok.");
}

export function parseThreadUrl(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (typeof value !== "string") throw new DomainError("INVALID", "Paste an https link to the chat.");
  const trimmed = value.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new DomainError("INVALID", "Paste an https link to the chat.");
  }
  if (url.protocol !== "https:") throw new DomainError("INVALID", "The chat link needs to start with https://.");
  return url.toString().slice(0, 500);
}

async function insertStored(event: StoredEvent): Promise<void> {
  if (!isSupabaseConfigured()) {
    await withDemoDb((db) => {
      db.aiEvents.unshift(event);
      db.aiEvents = db.aiEvents.slice(0, 200);
    });
    return;
  }
  const admin = createAdminClient();
  const { error } = await admin.from("ai_events").insert({
    id: event.id,
    user_id: event.userId,
    map_id: event.mapId,
    kind: event.kind,
    provider: event.provider,
    summary: event.summary,
    prompt_text: event.promptText,
    tool_name: event.toolName,
    metadata: event.metadata,
    created_at: event.createdAt,
  });
  if (error) throw new DomainError("DATABASE", error.message);
}

export async function recordMcpAction(input: {
  userId: string;
  provider: string;
  mapId: string | null;
  toolName: string;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await insertStored({
      id: crypto.randomUUID(),
      userId: input.userId,
      mapId: input.mapId,
      kind: "mcp_action",
      provider: clip(input.provider || "ai", 80) || "ai",
      summary: clip(input.summary, 240),
      promptText: null,
      toolName: clip(input.toolName, 80),
      metadata: input.metadata ?? {},
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("AI activity log failed", error);
  }
}

export async function recordPromptLaunch(
  actor: Actor,
  input: { mapId: string; provider: string; promptText: string; summary: string },
): Promise<AiEventJson> {
  const event: StoredEvent = {
    id: crypto.randomUUID(),
    userId: actor.userId,
    mapId: input.mapId,
    kind: "prompt_launched",
    provider: clip(input.provider, 40),
    summary: clip(input.summary, 240),
    promptText: clip(withoutCompany(input.promptText), 2000),
    toolName: null,
    metadata: {},
    createdAt: new Date().toISOString(),
  };
  if (!event.provider || !event.summary || !event.promptText) {
    throw new DomainError("INVALID", "Add a prompt before launching.");
  }
  try {
    await insertStored(event);
  } catch (error) {
    if (error instanceof DomainError && missingHistory({ message: error.message })) {
      throw new DomainError("DATABASE", `Apply ${AI_HISTORY_MIGRATION} before saving AI history.`);
    }
    throw error;
  }
  return toJson(event);
}

async function listStored(userId: string, mapId: string, limit: number): Promise<AiEventJson[]> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) =>
      db.aiEvents
        .filter((event) => event.userId === userId && event.mapId === mapId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit)
        .map(toJson),
    );
  }
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("ai_events")
    .select("id, map_id, kind, provider, summary, prompt_text, tool_name, created_at")
    .eq("user_id", userId)
    .eq("map_id", mapId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (missingHistory(error)) return [];
    throw new DomainError("DATABASE", error.message);
  }
  return (data ?? []).map((row) => ({
    id: String(row.id),
    map_id: typeof row.map_id === "string" ? row.map_id : null,
    kind: row.kind === "prompt_launched" ? "prompt_launched" : "mcp_action",
    provider: typeof row.provider === "string" ? row.provider : "ai",
    summary: typeof row.summary === "string" ? row.summary : "",
    prompt_text: typeof row.prompt_text === "string" ? row.prompt_text : null,
    tool_name: typeof row.tool_name === "string" ? row.tool_name : null,
    created_at: String(row.created_at),
  }));
}

export async function listMapEvents(userId: string, mapId: string, limit: number): Promise<AiEventJson[]> {
  try {
    return await listStored(userId, mapId, limit);
  } catch (error) {
    console.error("AI activity read failed", error);
    return [];
  }
}

const SEARCH_TOOLS = ["add_place", "bulk_add_places", "add_place_source"];
const SEARCH_EVENT_LIMIT = 500;

/** One person's questions about a map and what was saved for them, without the question text. */
export async function listSearchEvents(userId: string, mapId: string): Promise<SearchEvent[]> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) =>
      db.aiEvents
        .filter((event) => event.userId === userId && event.mapId === mapId)
        .filter((event) => event.kind === "prompt_launched" || SEARCH_TOOLS.includes(event.toolName ?? ""))
        .map(({ kind, toolName, metadata, createdAt }) => ({ kind, toolName, metadata, createdAt })),
    );
  }
  const { data, error } = await createAdminClient()
    .from("ai_events")
    .select("kind, tool_name, metadata, created_at")
    .eq("user_id", userId)
    .eq("map_id", mapId)
    .or(`kind.eq.prompt_launched,tool_name.in.(${SEARCH_TOOLS.join(",")})`)
    .order("created_at", { ascending: false })
    .limit(SEARCH_EVENT_LIMIT);
  if (error) {
    console.error("Search history read failed", error);
    return [];
  }
  return (data ?? []).map((row) => ({
    kind: String(row.kind),
    toolName: typeof row.tool_name === "string" ? row.tool_name : null,
    metadata: row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : null,
    createdAt: String(row.created_at),
  }));
}

export async function readThreadUrlForUser(userId: string, mapId: string): Promise<string | null> {
  try {
    if (!isSupabaseConfigured()) {
      return withDemoDb((db) => db.aiThreads[mapId] ?? null);
    }
    const admin = createAdminClient();
    const { data, error } = await admin.from("maps").select("ai_thread_url").eq("id", mapId).eq("owner_id", userId).maybeSingle();
    if (error || typeof data?.ai_thread_url !== "string") return null;
    return data.ai_thread_url || null;
  } catch (error) {
    console.error("AI thread read failed", error);
    return null;
  }
}

/** The caller has already checked that the actor owns the map. The phone app has no cookie session, so this cannot use one. */
export async function writeThreadUrl(actor: Actor, mapId: string, url: string | null): Promise<string | null> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) => {
      if (url) db.aiThreads[mapId] = url;
      else delete db.aiThreads[mapId];
      return url;
    });
  }
  const admin = createAdminClient();
  const { error } = await admin.from("maps").update({ ai_thread_url: url }).eq("id", mapId).eq("owner_id", actor.userId);
  if (error) {
    if (missingHistory(error)) {
      throw new DomainError("DATABASE", `Apply ${AI_HISTORY_MIGRATION} before saving a chat link.`);
    }
    throw new DomainError("DATABASE", error.message);
  }
  return url;
}
