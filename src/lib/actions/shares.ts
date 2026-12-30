"use server";

import type { MapShare, ShareDraft } from "@via-mx/shared/domain/shares";

import type { ActionResult } from "@/lib/actions/atlas";
import { getActor, type Actor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import { deleteShare, listShares, saveShare } from "@/lib/shares/service";

async function act<T>(work: (actor: Actor) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const actor = await getActor();
    if (!actor) return { ok: false, error: "Sign in to share your maps." };
    return { ok: true, data: await work(actor) };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

export async function listSharesAction(mapId: string): Promise<ActionResult<MapShare[]>> {
  return act((actor) => listShares(actor, mapId));
}

export async function saveShareAction(draft: ShareDraft): Promise<ActionResult<MapShare>> {
  return act((actor) => saveShare(actor, draft));
}

export async function deleteShareAction(id: string): Promise<ActionResult<null>> {
  return act(async (actor) => {
    await deleteShare(actor, id);
    return null;
  });
}
