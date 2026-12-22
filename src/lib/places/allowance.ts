import { DomainError } from "@/lib/domain/errors";

export const FREE_MONTHLY_SEARCHES = 50;

type ConsumeSearch = (userId: string, limit: number) => Promise<boolean>;

async function consumeInDatabase(userId: string, limit: number): Promise<boolean> {
  const { isSupabaseConfigured } = await import("@/lib/env");
  if (!isSupabaseConfigured()) return true;
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data, error } = await createAdminClient().rpc("consume_place_search", { p_user_id: userId, p_limit: limit });
  if (error) throw new Error("Could not check your search allowance. Try again.");
  return data === true;
}

function nextResetDate(now: Date): string {
  const firstOfNextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return firstOfNextMonth.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
}

/** Counts one paid place search against the user's month, or refuses when none are left. */
export async function spendPlaceSearch(
  userId: string,
  consume: ConsumeSearch = consumeInDatabase,
  now: Date = new Date(),
): Promise<void> {
  if (await consume(userId, FREE_MONTHLY_SEARCHES)) return;
  throw new DomainError(
    "SEARCH_LIMIT",
    `You've used your ${FREE_MONTHLY_SEARCHES} free place searches this month. They reset on ${nextResetDate(now)}.`,
  );
}
