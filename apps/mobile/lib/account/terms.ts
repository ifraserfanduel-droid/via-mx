import type { User } from "@supabase/supabase-js";
import { acceptedTerms, termsAcceptance } from "@via-mx/shared/profile/setup";

import { getSupabase } from "@/lib/supabase";

export function hasAcceptedTerms(user: User): boolean {
  return acceptedTerms(user.user_metadata);
}

/** Keeps a record, on the account, of which terms were agreed to and when. */
export async function acceptTerms(): Promise<void> {
  const { error } = await getSupabase().auth.updateUser({ data: termsAcceptance(new Date()) });
  if (error) throw error;
}
