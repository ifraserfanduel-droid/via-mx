import type { SetupAttempt } from "@/lib/ai/setup-attempt";
import { getSupabase } from "@/lib/supabase";
import Constants from "expo-constants";
import { Platform } from "react-native";

export type UsageEvent =
  | "app_opened"
  | "setup_step_2"
  | "setup_step_3"
  | "setup_step_4"
  | "setup_finished"
  | "setup_no_location"
  | "ask_ai_opened"
  | "post_shared";

const FIRST_SETUP_MS = 30 * 60 * 1000;
const version = Constants.expoConfig?.version ?? "";
let setupFinishedAt = 0;
let queue: Promise<unknown> = Promise.resolve();

/** Sent one at a time, in order. Counting must never get in the way, so failures are ignored. */
function send(name: string, values: Record<string, unknown>) {
  queue = queue.then(async () => {
    await getSupabase().rpc(name, { ...values, p_platform: Platform.OS, p_version: version });
  }).catch(() => undefined);
}

/** Counts that something happened today. Takes fixed names only, so nothing personal can be sent. */
export function recordUsage(event: UsageEvent) {
  if (event === "setup_finished") setupFinishedAt = Date.now();
  send("record_usage", { p_event: event });
}

export function recordAiSetup(attempt: SetupAttempt) {
  send("record_ai_setup", {
    p_attempt: attempt.id,
    p_provider: attempt.provider,
    p_first_setup: Date.now() - setupFinishedAt < FIRST_SETUP_MS,
    p_guided: attempt.guided,
    p_furthest: attempt.furthest,
    p_had_error: attempt.hadError,
    p_outcome: attempt.outcome,
  });
}

/** Null when it cannot be checked. */
export async function loadUsageSharing(): Promise<boolean | null> {
  const { data, error } = await getSupabase().rpc("usage_sharing");
  return error || typeof data !== "boolean" ? null : data;
}

export async function saveUsageSharing(on: boolean): Promise<void> {
  const { error } = await getSupabase().rpc("set_usage_sharing", { p_on: on });
  if (error) throw new Error("Could not save. Check your connection and try again.");
}
