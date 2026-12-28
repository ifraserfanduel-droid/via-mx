import type { User } from "@supabase/supabase-js";

import { getSupabase } from "@/lib/supabase";

/** Change this when the terms change in a way people need to agree to again. */
const TERMS_VERSION = "2026-12-22";

export function hasAcceptedTerms(user: User): boolean {
  return user.user_metadata.terms_version === TERMS_VERSION;
}

/** Keeps a record, on the account, of which terms were agreed to and when. */
export async function acceptTerms(): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({
    data: { terms_version: TERMS_VERSION, terms_accepted_at: new Date().toISOString() },
  });
  if (error) throw error;
}
