import type { AiEventJson, PreferredAi } from "@via-mx/shared/ai/launch";
import type { PlaceSearchResult, PlanProposalRecord, PlanSettings } from "@via-mx/shared/domain/types";

import { webAppOrigin } from "@/lib/env-web";
import { getSupabase } from "@/lib/supabase";

async function bearerHeaders(extra?: HeadersInit): Promise<HeadersInit> {
  const { data } = await getSupabase().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Sign in to continue.");
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${webAppOrigin()}${path}`, {
    ...init,
    headers: await bearerHeaders(init?.headers),
  });
  const body = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`);
  return body;
}

/** Approves an AI connector with the app's own sign-in, returning the provider's callback address. */
export async function approveConnector(fields: Record<string, string>) {
  return apiJson<{ redirectUrl: string }>("/api/oauth/authorize/app", {
    method: "POST",
    body: JSON.stringify(fields),
  });
}

export async function previewImportedLink(mapId: string, url: string) {
  return apiJson<{ preview: unknown; query: string | null; results: unknown[] }>(`/api/maps/${mapId}/sources/preview`, {
    method: "POST",
    body: JSON.stringify({ url }),
  });
}

export async function commitImportedLink(
  mapId: string,
  input: Record<string, unknown>,
) {
  return apiJson<{ ok: boolean }>(`/api/maps/${mapId}/sources/commit`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export interface FoundPlace {
  asked: string;
  place: PlaceSearchResult;
  sure: boolean;
  /** A map's id, Everywhere, or a city to start. */
  saveTo: string;
}

export async function findPostPlaces(mapId: string | null, text: string) {
  return apiJson<{ link: string | null; places: FoundPlace[]; choices: { id: string; title: string }[]; note: string | null }>("/api/sources/post", {
    method: "POST",
    body: JSON.stringify({ mapId, text }),
  });
}

export async function savePostPlaces(
  mapId: string | null,
  input: { places: (PlaceSearchResult & { saveTo: string })[]; link: string | null; listId: string | null },
) {
  return apiJson<{ saved: number; placeIds: string[]; openMapId: string }>("/api/sources/post", {
    method: "POST",
    body: JSON.stringify({ mapId, ...input }),
  });
}

export async function generatePlan(mapId: string, dayId?: string | null) {
  return apiJson<{ proposal: PlanProposalRecord }>(`/api/maps/${mapId}/plan/generate`, {
    method: "POST",
    body: JSON.stringify({ dayId: dayId ?? null }),
  });
}

export async function swapPlanStop(mapId: string, stopId: string) {
  return apiJson<{ proposal: PlanProposalRecord }>(`/api/maps/${mapId}/plan/swap`, {
    method: "POST",
    body: JSON.stringify({ stopId }),
  });
}

export async function acceptPlanProposal(mapId: string, proposalId: string, choice?: number | null) {
  return apiJson<{ ok: true }>(`/api/maps/${mapId}/plan/proposals/${proposalId}/accept`, {
    method: "POST",
    body: JSON.stringify({ choice: choice ?? null }),
  });
}

export async function discardPlanProposal(mapId: string, proposalId: string) {
  return apiJson<{ ok: true }>(`/api/maps/${mapId}/plan/proposals/${proposalId}/discard`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function setupPlan(
  mapId: string,
  input: {
    startDate: string;
    endDate: string;
    bases?: { date: string; name?: string | null; placeId?: string | null; lat?: number | null; lng?: number | null }[];
    settings?: PlanSettings;
  },
) {
  return apiJson<{ ok?: boolean }>(`/api/maps/${mapId}/plan/setup`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function refreshPlanLegs(mapId: string, dayId?: string | null) {
  return apiJson<{ days: unknown[]; stops: unknown[] }>(`/api/maps/${mapId}/plan/legs`, {
    method: "POST",
    body: JSON.stringify({ dayId: dayId ?? null }),
  });
}

export async function acceptInviteToken(token: string) {
  return apiJson<{ mapId: string; status: string }>(`/api/invites/${encodeURIComponent(token)}/accept`, {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Via-MX place row id (UUID), not Google place id. */
export async function fetchPlacePhotos(viaPlaceId: string) {
  return apiJson<{ photos: { name: string; attributions?: { displayName?: string }[]; authorAttributions?: { displayName?: string }[] }[] }>(
    `/api/places/${encodeURIComponent(viaPlaceId)}/photos`,
  );
}

export function placePhotoUrl(photoName: string): string {
  return `${webAppOrigin()}/api/places/photos/media?name=${encodeURIComponent(photoName)}`;
}

export async function patchPreferredAi(preferred: PreferredAi) {
  return apiJson<{ preferred_ai?: PreferredAi | null }>("/api/profile", {
    method: "PATCH",
    body: JSON.stringify({ preferred_ai: preferred }),
  });
}

export async function fetchAiEvents(mapId: string) {
  return apiJson<{ events?: AiEventJson[]; ai_thread_url?: string | null }>(`/api/maps/${mapId}/ai-events`);
}

export async function postAiPromptLaunch(
  mapId: string,
  body: { provider: PreferredAi; prompt_text: string; summary: string },
) {
  return apiJson<{ event?: AiEventJson }>(`/api/maps/${mapId}/ai-events`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function patchMapAiThread(mapId: string, aiThreadUrl: string) {
  return apiJson<{ ai_thread_url?: string | null }>(`/api/maps/${mapId}/ai-thread`, {
    method: "PATCH",
    body: JSON.stringify({ ai_thread_url: aiThreadUrl }),
  });
}

export interface TestRunListItem {
  id: string;
  label: string;
  area_query: string;
  ai_name: string;
  status: string;
  created_at: string;
}

export async function fetchTestRuns() {
  return apiJson<{ runs?: TestRunListItem[] }>("/api/test-runs");
}

export async function startTestRun(areaQuery: string, aiName: string) {
  return apiJson<{ run?: TestRunListItem; prompt?: string; summary?: string; error?: string }>("/api/test-runs", {
    method: "POST",
    body: JSON.stringify({ area_query: areaQuery, ai_name: aiName }),
  });
}

export async function placeLookup<T>(body: Record<string, unknown>) {
  return apiJson<T>("/api/places/lookup", { method: "POST", body: JSON.stringify(body) });
}

/** iPhone sends a one-time code; Android sends the token from Apple's web sign-in. */
export type AppleConfirmation = { appleAuthorizationCode?: string; appleRefreshToken?: string };

export async function deleteAccountRequest(confirmation: AppleConfirmation) {
  return apiJson<{ ok: true }>("/api/account", {
    method: "DELETE",
    body: JSON.stringify(confirmation),
  });
}
