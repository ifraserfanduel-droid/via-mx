"use server";

import { cookies } from "next/headers";

import { getActor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import type { AtlasBundle, DiscoverMap, UserProfile } from "@/lib/domain/types";
import { ICON_MODE_COOKIE, type IconMode } from "@/lib/icons/mode";
import { discoverMaps, planTrip, saveIconMode, saveTaste, saveTripRoute, type PlanTripInput, type SaveTasteInput } from "@/lib/profile/service";
import type { ActionResult } from "@/lib/actions/atlas";

async function act<T>(work: (actor: NonNullable<Awaited<ReturnType<typeof getActor>>>) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const actor = await getActor();
    if (!actor) return { ok: false, error: "Sign in to edit your maps." };
    return { ok: true, data: await work(actor) };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, error: error.message };
    console.error(error);
    const message = error instanceof Error ? error.message : "Something went wrong. Try again.";
    return { ok: false, error: message };
  }
}

export async function saveTasteAction(input: SaveTasteInput): Promise<ActionResult<{ profile: UserProfile; bundle: AtlasBundle }>> {
  return act((actor) => saveTaste(actor, input));
}

export async function planTripAction(input: PlanTripInput): Promise<ActionResult<{ profile: UserProfile; bundle: AtlasBundle }>> {
  return act((actor) => planTrip(actor, input));
}

export async function saveTripRouteAction(
  mapId: string,
  input: PlanTripInput,
): Promise<ActionResult<{ profile: UserProfile; bundle: AtlasBundle }>> {
  return act((actor) => saveTripRoute(actor, mapId, input));
}

export async function discoverMapsAction(city: string | null): Promise<ActionResult<DiscoverMap[]>> {
  return act((actor) => discoverMaps(actor, city));
}

export async function saveIconModeAction(mode: IconMode): Promise<ActionResult<UserProfile>> {
  return act(async (actor) => {
    const profile = await saveIconMode(actor, mode);
    if (actor.mode === "supabase") {
      const jar = await cookies();
      jar.set(ICON_MODE_COOKIE, profile.iconMode, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    }
    return profile;
  });
}
