import { deleteAccount } from "@/lib/account/delete-account";
import { getActorForRequest } from "@/lib/auth/context";
import { collabStatus } from "@/lib/collab/service";
import { createClient } from "@/lib/supabase/server";

export async function DELETE(request: Request) {
  const actor = await getActorForRequest(request);
  if (!actor) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  if (actor.mode === "demo") {
    return Response.json({ error: "The demo atlas has no account to delete." }, { status: 400 });
  }
  const body = (await request.json().catch(() => null)) as { appleAuthorizationCode?: unknown } | null;
  const code = typeof body?.appleAuthorizationCode === "string" ? body.appleAuthorizationCode : null;
  try {
    await deleteAccount(actor.userId, code);
  } catch (error) {
    return collabStatus(error);
  }
  // Clears the web session cookies; a no-op for the mobile bearer token.
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  return Response.json({ ok: true });
}
