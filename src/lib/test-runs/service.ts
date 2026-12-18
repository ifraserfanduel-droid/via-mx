import "server-only";

import { withDemoDb } from "@/lib/demo/file-repo";
import { DomainError } from "@/lib/domain/errors";
import { isSupabaseConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  buildNewTestPlace,
  buildNewTestRun,
  memoryClearRun,
  memoryCreateRun,
  memoryGetDetail,
  memorySavePlace,
  presentTestRun,
  presentTestRunList,
  sourcesFromJson,
  summarizePlaces,
  type TestRunMemory,
} from "@/lib/test-runs/model";
import type {
  SaveTestPlaceInput,
  SocialTestPlace,
  SocialTestRun,
  SocialTestRunDetail,
} from "@/lib/test-runs/types";

export const SOCIAL_TEST_RUNS_MIGRATION = "supabase/migrations/20261215220000_social_test_runs.sql";
export { presentTestRun, presentTestRunList };

function missingTables(error: { message?: string } | null): boolean {
  const message = error?.message?.toLowerCase() ?? "";
  return message.includes("social_test_runs") || message.includes("social_test_places");
}

function migrationHint(): DomainError {
  return new DomainError("DATABASE", `Apply ${SOCIAL_TEST_RUNS_MIGRATION} before using social test runs.`);
}

function runFromRow(row: Record<string, unknown>): SocialTestRun {
  return {
    id: String(row.id),
    userId: String(row.user_id ?? row.userId),
    label: String(row.label ?? ""),
    areaQuery: String(row.area_query ?? row.areaQuery ?? ""),
    aiName: String(row.ai_name ?? row.aiName ?? ""),
    status: row.status === "cleared" ? "cleared" : "active",
    createdAt: String(row.created_at ?? row.createdAt),
  };
}

function placeFromRow(row: Record<string, unknown>): SocialTestPlace {
  return {
    id: String(row.id),
    testRunId: String(row.test_run_id ?? row.testRunId),
    name: String(row.name ?? ""),
    creatorSays:
      typeof row.creator_says === "string"
        ? row.creator_says
        : typeof row.creatorSays === "string"
          ? row.creatorSays
          : null,
    sources: sourcesFromJson(row.sources),
    createdAt: String(row.created_at ?? row.createdAt),
  };
}

function demoStore(db: { socialTestRuns?: SocialTestRun[]; socialTestPlaces?: SocialTestPlace[] }): TestRunMemory {
  if (!Array.isArray(db.socialTestRuns)) db.socialTestRuns = [];
  if (!Array.isArray(db.socialTestPlaces)) db.socialTestPlaces = [];
  return { runs: db.socialTestRuns, places: db.socialTestPlaces };
}

export async function createTestRun(
  userId: string,
  input: { label?: string | null; areaQuery?: string | null; aiName: string },
): Promise<SocialTestRun> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) => memoryCreateRun(demoStore(db), userId, input));
  }

  const run = buildNewTestRun(userId, input);
  const supabase = await createClient();
  const { error } = await supabase.from("social_test_runs").insert({
    id: run.id,
    user_id: run.userId,
    label: run.label,
    area_query: run.areaQuery,
    ai_name: run.aiName,
    status: run.status,
    created_at: run.createdAt,
  });
  if (error) {
    if (missingTables(error)) throw migrationHint();
    throw new DomainError("DATABASE", error.message);
  }
  return run;
}

export async function listTestRuns(userId: string, limit = 20): Promise<SocialTestRun[]> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) =>
      demoStore(db)
        .runs.filter((run) => run.userId === userId && run.status === "active")
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit),
    );
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("social_test_runs")
    .select("id, user_id, label, area_query, ai_name, status, created_at")
    .eq("user_id", userId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    if (missingTables(error)) return [];
    throw new DomainError("DATABASE", error.message);
  }
  return (data ?? []).map((row) => runFromRow(row as Record<string, unknown>));
}

export async function getTestRunDetail(userId: string, runId: string): Promise<SocialTestRunDetail | null> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) => memoryGetDetail(demoStore(db), userId, runId));
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("social_test_runs")
    .select("id, user_id, label, area_query, ai_name, status, created_at")
    .eq("id", runId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missingTables(error)) throw migrationHint();
    throw new DomainError("DATABASE", error.message);
  }
  if (!data) return null;
  const { data: places, error: placeError } = await supabase
    .from("social_test_places")
    .select("id, test_run_id, name, creator_says, sources, created_at")
    .eq("test_run_id", runId)
    .order("created_at", { ascending: true });
  if (placeError) throw new DomainError("DATABASE", placeError.message);
  const parsed = (places ?? []).map((row) => placeFromRow(row as Record<string, unknown>));
  return { ...runFromRow(data as Record<string, unknown>), places: parsed, summary: summarizePlaces(parsed) };
}

/** MCP path: admin client, still scoped to the authenticated MCP user. */
export async function getTestRunDetailForActor(userId: string, runId: string): Promise<SocialTestRunDetail | null> {
  if (!isSupabaseConfigured()) return getTestRunDetail(userId, runId);

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("social_test_runs")
    .select("id, user_id, label, area_query, ai_name, status, created_at")
    .eq("id", runId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    if (missingTables(error)) throw migrationHint();
    throw new DomainError("DATABASE", error.message);
  }
  if (!data) return null;
  const { data: places, error: placeError } = await admin
    .from("social_test_places")
    .select("id, test_run_id, name, creator_says, sources, created_at")
    .eq("test_run_id", runId)
    .order("created_at", { ascending: true });
  if (placeError) throw new DomainError("DATABASE", placeError.message);
  const parsed = (places ?? []).map((row) => placeFromRow(row as Record<string, unknown>));
  return { ...runFromRow(data as Record<string, unknown>), places: parsed, summary: summarizePlaces(parsed) };
}

export async function saveTestRunPlace(userId: string, input: SaveTestPlaceInput): Promise<SocialTestPlace> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) => memorySavePlace(demoStore(db), userId, input));
  }

  const place = buildNewTestPlace(input);
  const admin = createAdminClient();
  const { data: run, error: runError } = await admin
    .from("social_test_runs")
    .select("id, status")
    .eq("id", place.testRunId)
    .eq("user_id", userId)
    .maybeSingle();
  if (runError) {
    if (missingTables(runError)) throw migrationHint();
    throw new DomainError("DATABASE", runError.message);
  }
  if (!run) throw new DomainError("NOT_FOUND", "Test run not found.");
  if (run.status !== "active") throw new DomainError("INVALID", "That test run was cleared.");

  const { error } = await admin.from("social_test_places").insert({
    id: place.id,
    test_run_id: place.testRunId,
    name: place.name,
    creator_says: place.creatorSays,
    sources: place.sources.map((source) => ({
      platform: source.platform,
      url: source.url,
      creator_handle: source.creatorHandle,
      follower_count: source.followerCount,
      post_views: source.postViews,
      post_likes: source.postLikes,
      quote: source.quote,
    })),
    created_at: place.createdAt,
  });
  if (error) throw new DomainError("DATABASE", error.message);
  return place;
}

export async function clearTestRun(userId: string, runId: string): Promise<{ cleared: true; deletedPlaces: number }> {
  if (!isSupabaseConfigured()) {
    return withDemoDb((db) => memoryClearRun(demoStore(db), userId, runId));
  }

  const admin = createAdminClient();
  const { data: run, error: runError } = await admin
    .from("social_test_runs")
    .select("id")
    .eq("id", runId)
    .eq("user_id", userId)
    .maybeSingle();
  if (runError) {
    if (missingTables(runError)) throw migrationHint();
    throw new DomainError("DATABASE", runError.message);
  }
  if (!run) throw new DomainError("NOT_FOUND", "Test run not found.");

  const { data: places, error: countError } = await admin
    .from("social_test_places")
    .select("id")
    .eq("test_run_id", runId);
  if (countError) throw new DomainError("DATABASE", countError.message);
  const deletedPlaces = places?.length ?? 0;

  const { error: deleteError } = await admin.from("social_test_runs").delete().eq("id", runId).eq("user_id", userId);
  if (deleteError) throw new DomainError("DATABASE", deleteError.message);
  return { cleared: true, deletedPlaces };
}
