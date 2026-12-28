import "server-only";

import type { Actor } from "@/lib/auth/context";
import { listTripPeople } from "@/lib/collab/service";
import { DEMO_USER_ID } from "@/lib/demo/constants";
import { readDemoProfile } from "@/lib/demo/file-repo";
import { loadSnapshot } from "@/lib/domain/service";
import type { TasteProfile } from "@/lib/domain/types";
import { isSupabaseConfigured } from "@/lib/env";
import { emptyTaste, unionDietary } from "@/lib/profile/model";
import { loadProfileForUser } from "@/lib/profile/service";

type Gate = Pick<Actor, "userId" | "displayName" | "repo">;

async function tasteForMember(userId: string): Promise<TasteProfile> {
  if (!isSupabaseConfigured()) {
    if (userId !== DEMO_USER_ID) return emptyTaste();
    return (await readDemoProfile()).tasteProfile;
  }
  return (await loadProfileForUser(userId)).tasteProfile;
}

function planningTaste(taste: TasteProfile): Record<string, unknown> {
  const hidden = new Set(taste.privateFields);
  const profile: Record<string, unknown> = {
    dietary: taste.dietary,
    foodVibe: taste.foodVibe,
    drinkVibe: taste.drinkVibe,
    budget: taste.budget,
    pace: taste.pace,
    interests: taste.interests,
    gettingAround: taste.gettingAround,
  };
  if (!hidden.has("companions")) {
    profile.companions = taste.companions;
    profile.children = taste.children;
  }
  if (!hidden.has("mustHaves")) profile.mustHaves = taste.mustHaves;
  if (!hidden.has("dealbreakers")) profile.dealbreakers = taste.dealbreakers;
  if (!hidden.has("notes")) profile.notes = taste.notes;
  return profile;
}

export async function getGroupPreferences(actor: Gate, mapId: string) {
  const displayName =
    actor.displayName ?? (!isSupabaseConfigured() && actor.userId === DEMO_USER_ID ? "Demo traveler" : null);
  const [{ members }, snapshot] = await Promise.all([
    listTripPeople({ userId: actor.userId, displayName, repo: actor.repo }, mapId),
    loadSnapshot(actor.repo, actor.userId, mapId),
  ]);
  const diets: string[][] = [];
  const people = [];
  for (const member of members) {
    const taste = await tasteForMember(member.userId);
    diets.push(taste.dietary);
    people.push({
      display_name: member.displayName,
      role: member.role,
      is_you: member.isYou,
      taste_profile: planningTaste(taste),
    });
  }
  const override = snapshot.map.tripBrief.dietaryOverride ?? [];
  return {
    map_id: mapId,
    member_count: people.length,
    dietary: unionDietary(diets, override),
    dietary_override: override.filter((item) => item !== "None"),
    members: people,
  };
}
