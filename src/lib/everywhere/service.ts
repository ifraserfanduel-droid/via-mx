import "server-only";

import type { Actor } from "@/lib/auth/context";
import { createMap } from "@/lib/domain/service";

const TITLE = "Everywhere";

/** The map for places with no city yet. It is made the first time one is saved. */
export async function ensureEverywhere(actor: Actor): Promise<string> {
  const find = async () => (await actor.repo.listMaps(actor.userId)).find((map) => map.isEverywhere)?.id;
  const existing = await find();
  if (existing) return existing;
  try {
    const made = await createMap(actor.repo, actor.userId, { title: TITLE, kind: "hometown", coverEmoji: "map", centerLat: 0, centerLng: 0, isEverywhere: true });
    return made.id;
  } catch (error) {
    // Two saves at once: the database allows only one, so use the other's.
    const other = await find();
    if (other) return other;
    throw error;
  }
}
