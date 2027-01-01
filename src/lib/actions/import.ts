"use server";

import type { ActionResult } from "@/lib/actions/atlas";
import { getActor, type Actor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import type { ImportItem, ImportResult, RowMatch, SavedRow } from "@/lib/import/google-lists";
import { importPlaces, matchRows, undoImport } from "@/lib/import/service";

async function act<T>(work: (actor: Actor) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const actor = await getActor();
    if (!actor) return { ok: false, error: "Sign in to import places." };
    return { ok: true, data: await work(actor) };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Something went wrong. Try again." };
  }
}

export async function matchRowsAction(mapId: string | null, rows: SavedRow[]): Promise<ActionResult<RowMatch[]>> {
  return act((actor) => matchRows(actor, mapId, rows));
}

export async function importPlacesAction(input: { mapId: string; listId: string | null; listName: string; items: ImportItem[] }): Promise<ActionResult<ImportResult>> {
  return act((actor) => importPlaces(actor, input));
}

export async function undoImportAction(input: { mapId: string; placeIds: string[]; listIds: string[] }): Promise<ActionResult<null>> {
  return act(async (actor) => {
    await undoImport(actor, input);
    return null;
  });
}
