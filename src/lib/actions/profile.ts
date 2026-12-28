"use server";

import { cookies } from "next/headers";

import { termsAcceptance } from "@via-mx/shared/profile/setup";

import { getActor, type Actor } from "@/lib/auth/context";
import { DomainError } from "@/lib/domain/errors";
import type { AtlasBundle, DiscoverMap, UserProfile } from "@/lib/domain/types";
import { cityNameAt, geocodeQuery } from "@/lib/google/places";
import { ICON_MODE_COOKIE, type IconMode } from "@/lib/icons/mode";
import { allowBackgroundCall } from "@/lib/places/allowance";
import { discoverMaps, loadProfile, planTrip, saveIconMode, saveTaste, saveTripRoute, type PlanTripInput, type SaveTasteInput } from "@/lib/profile/service";
import { createClient } from "@/lib/supabase/server";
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

/** Setup looks up cities on a paid service, so it is limited and closed to finished accounts. */
async function requireSetupLookup(actor: Actor): Promise<void> {
  if ((await loadProfile(actor)).onboardingCompleted) throw new DomainError("INVALID", "Your setup is already finished.");
  if (!(await allowBackgroundCall(actor.userId, "enrich"))) {
    throw new DomainError("SEARCH_LIMIT", "Too many city lookups this month. Contact support to finish setting up.");
  }
}

/** The city at a browser's position, or null when it cannot be named. */
export async function cityAtAction(point: { lat: number; lng: number }): Promise<ActionResult<string | null>> {
  return act(async (actor) => {
    await requireSetupLookup(actor);
    return cityNameAt(point.lat, point.lng);
  });
}

/** First setup step: records that the terms were agreed to and checks the city exists. */
export async function startSetupAction(input: { city: string; agreed: boolean }): Promise<ActionResult<{ lat: number; lng: number }>> {
  return act(async (actor) => {
    if (!input.agreed) throw new DomainError("INVALID", "Agree to the terms to continue.");
    await requireSetupLookup(actor);
    const point = await geocodeQuery(input.city.trim().slice(0, 80));
    if (!point) throw new DomainError("INVALID", "Couldn't find that city. Check the spelling, or add the country.");
    if (actor.mode === "supabase") {
      const { error } = await (await createClient()).auth.updateUser({ data: termsAcceptance(new Date()) });
      if (error) throw new DomainError("DATABASE", error.message);
    }
    return point;
  });
}

export async function finishSetupAction(
  input: SaveTasteInput & { name: string },
): Promise<ActionResult<{ profile: UserProfile; bundle: AtlasBundle }>> {
  return act(async (actor) => {
    const name = input.name.trim().slice(0, 60);
    if (name && actor.mode === "supabase") {
      const { error } = await (await createClient()).from("profiles").update({ display_name: name }).eq("id", actor.userId);
      if (error) throw new DomainError("DATABASE", error.message);
    }
    return saveTaste(actor, input);
  });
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
