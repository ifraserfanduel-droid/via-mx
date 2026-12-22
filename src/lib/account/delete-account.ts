import "server-only";

import { appleKeyConfig, revokeAppleAccess } from "@/lib/account/apple-revoke";
import { DomainError } from "@/lib/domain/errors";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Permanently deletes a user. Every user-owned table cascades from auth.users,
 * including hosted maps and their places.
 */
export async function deleteAccount(userId: string, appleAuthorizationCode: string | null): Promise<void> {
  const admin = createAdminClient();
  if (appleAuthorizationCode) {
    const { data, error } = await admin.auth.admin.getUserById(userId);
    if (error || !data.user) throw new DomainError("NOT_FOUND", "Account not found.");
    const identity = data.user.identities?.find((item) => item.provider === "apple");
    if (identity) {
      const config = appleKeyConfig();
      if (!config) throw new DomainError("APPLE", "Account deletion is not available right now.");
      const expectedSubject = String(identity.identity_data?.sub ?? identity.id);
      await revokeAppleAccess({ authorizationCode: appleAuthorizationCode, expectedSubject }, config);
    }
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("Account deletion failed", error);
    throw new DomainError("UNAVAILABLE", "Could not delete your account. Please try again.");
  }
}
