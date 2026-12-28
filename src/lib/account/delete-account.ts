import "server-only";

import { APPLE_WEB_CLIENT_ID, appleKeyConfig, revokeAppleAccess, revokeAppleRefreshToken } from "@/lib/account/apple-revoke";
import { DomainError } from "@/lib/domain/errors";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Permanently deletes a user. Every user-owned table cascades from auth.users,
 * including hosted maps and their places.
 */
export async function deleteAccount(
  userId: string,
  apple: { authorizationCode: string | null; refreshToken: string | null },
): Promise<void> {
  const admin = createAdminClient();
  if (apple.authorizationCode || apple.refreshToken) {
    const { data, error } = await admin.auth.admin.getUserById(userId);
    if (error || !data.user) throw new DomainError("NOT_FOUND", "Account not found.");
    const identity = data.user.identities?.find((item) => item.provider === "apple");
    if (identity) {
      const config = appleKeyConfig();
      if (!config) throw new DomainError("APPLE", "Account deletion is not available right now.");
      if (apple.authorizationCode) {
        const expectedSubject = String(identity.identity_data?.sub ?? identity.id);
        await revokeAppleAccess({ authorizationCode: apple.authorizationCode, expectedSubject }, config);
      } else if (apple.refreshToken) {
        await revokeAppleRefreshToken(apple.refreshToken, { ...config, clientId: APPLE_WEB_CLIENT_ID });
      }
    }
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    console.error("Account deletion failed", error);
    throw new DomainError("UNAVAILABLE", "Could not delete your account. Please try again.");
  }
}
