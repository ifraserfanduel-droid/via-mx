import type { PreferredAi } from "@via-mx/shared/ai/launch";
import { DomainError } from "@via-mx/shared/domain/errors";
import type { TasteProfile, UserProfile } from "@via-mx/shared/domain/types";
import { emptyProfile, normalizeProfile, normalizeTaste } from "@via-mx/shared/profile/model";

import { getSupabase } from "@/lib/supabase";

function profileFromRow(data: Record<string, unknown>): UserProfile {
  return normalizeProfile({
    homeCity: data.home_city,
    tasteProfile: data.taste_profile,
    onboardingCompleted: data.onboarding_completed,
    preferredAi: data.preferred_ai,
    iconMode: data.icon_mode,
  });
}

export async function loadUserProfile(userId: string): Promise<UserProfile> {
  const columns = "home_city, taste_profile, onboarding_completed, preferred_ai, icon_mode";
  const { data, error } = await getSupabase().from("profiles").select(columns).eq("id", userId).maybeSingle();
  if (error) {
    const message = error.message.toLowerCase();
    if (message.includes("taste_profile") || message.includes("home_city")) return emptyProfile();
    throw new DomainError("DATABASE", error.message);
  }
  return data ? profileFromRow(data as Record<string, unknown>) : emptyProfile();
}

export async function saveUserProfile(userId: string, profile: UserProfile): Promise<UserProfile> {
  const saved = normalizeProfile(profile);
  const base = {
    home_city: saved.homeCity,
    taste_profile: saved.tasteProfile,
    onboarding_completed: saved.onboardingCompleted,
  };
  let payload: Record<string, unknown> = { ...base, preferred_ai: saved.preferredAi, icon_mode: saved.iconMode };
  let { error } = await getSupabase().from("profiles").update(payload).eq("id", userId);
  if (error?.message.toLowerCase().includes("icon_mode")) {
    payload = { ...base, preferred_ai: saved.preferredAi };
    ({ error } = await getSupabase().from("profiles").update(payload).eq("id", userId));
  }
  if (error?.message.toLowerCase().includes("preferred_ai")) {
    ({ error } = await getSupabase().from("profiles").update(base).eq("id", userId));
  }
  if (error) throw new DomainError("DATABASE", error.message);
  return saved;
}

/** The name people on shared trips see. */
export async function saveDisplayName(userId: string, name: string): Promise<void> {
  const { error } = await getSupabase().from("profiles").update({ display_name: name }).eq("id", userId);
  if (error) throw new DomainError("DATABASE", error.message);
}

export type SaveTasteInput = { homeCity: string; taste: TasteProfile };

export async function savePreferredAi(userId: string, preferredAi: PreferredAi | null): Promise<UserProfile> {
  const existing = await loadUserProfile(userId);
  return saveUserProfile(userId, { ...existing, preferredAi });
}

export async function saveIconMode(userId: string, iconMode: UserProfile["iconMode"]): Promise<UserProfile> {
  const existing = await loadUserProfile(userId);
  return saveUserProfile(userId, { ...existing, iconMode });
}

export async function saveTasteProfile(userId: string, input: SaveTasteInput): Promise<UserProfile> {
  const homeCity = input.homeCity.trim();
  if (!homeCity) throw new DomainError("INVALID", "Add your home city to finish.");
  const existing = await loadUserProfile(userId);
  return saveUserProfile(userId, {
    ...existing,
    homeCity,
    tasteProfile: normalizeTaste({ declinedSuggestions: existing.tasteProfile.declinedSuggestions, ...input.taste }),
    onboardingCompleted: true,
  });
}