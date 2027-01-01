import { DomainError } from "@/lib/domain/errors";
import { MONTHLY_IMPORT_LOOKUPS } from "@/lib/import/google-lists";

export const FREE_MONTHLY_SEARCHES = 50;

/** Ceilings for paid calls the user does not consciously make. Normal use stays well below them. */
const BACKGROUND_CEILINGS = { autocomplete: 1000, suggestion: 50, enrich: 200, refresh: 200 } as const;

type BackgroundKind = keyof typeof BACKGROUND_CEILINGS;
type CallKind = "search" | "import" | BackgroundKind;
type ConsumeSearch = (userId: string, limit: number, kind: CallKind) => Promise<boolean>;

async function consumeInDatabase(userId: string, limit: number, kind: CallKind): Promise<boolean> {
  const { isSupabaseConfigured } = await import("@/lib/env");
  if (!isSupabaseConfigured()) return true;
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const { data, error } = await createAdminClient().rpc("consume_place_search", { p_user_id: userId, p_limit: limit, p_kind: kind });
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
  if (await consume(userId, FREE_MONTHLY_SEARCHES, "search")) return;
  throw new DomainError(
    "SEARCH_LIMIT",
    `You've used your ${FREE_MONTHLY_SEARCHES} free place searches this month. They reset on ${nextResetDate(now)}.`,
  );
}

/** False once this month's ceiling is reached, so the caller can skip the paid call. */
export async function allowBackgroundCall(
  userId: string,
  kind: BackgroundKind,
  consume: ConsumeSearch = consumeInDatabase,
): Promise<boolean> {
  return consume(userId, BACKGROUND_CEILINGS[kind], kind);
}

/** False once this month's imported places are used up. */
export async function allowImportLookup(userId: string, consume: ConsumeSearch = consumeInDatabase): Promise<boolean> {
  return consume(userId, MONTHLY_IMPORT_LOOKUPS, "import");
}
