import type { PlanBudget, PlanPace, PlanSettings, PlanTransport } from "@/lib/domain/types";

const PACES: PlanPace[] = ["Relaxed", "Balanced", "Packed"];
const BUDGETS: PlanBudget[] = ["$", "$$", "$$$", "Mix"];
const TRANSPORTS: PlanTransport[] = ["walk_taxi", "bike", "car"];

export function emptyPlanSettings(): PlanSettings {
  return {};
}

function clock(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const match = value.match(/^(\d{2}):(\d{2})/);
  if (!match) return undefined;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return undefined;
  return `${match[1]}:${match[2]}`;
}

function strings(value: unknown, limit: number): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const items = value.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  return items.length > 0 ? items.slice(0, limit) : undefined;
}

export function normalizePlanSettings(value: unknown): PlanSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const settings: PlanSettings = {};
  if (PACES.includes(raw.pace as PlanPace)) settings.pace = raw.pace as PlanPace;
  if (BUDGETS.includes(raw.budget as PlanBudget)) settings.budget = raw.budget as PlanBudget;
  if (TRANSPORTS.includes(raw.transport as PlanTransport)) settings.transport = raw.transport as PlanTransport;
  const dayStart = clock(raw.dayStart);
  const dayEnd = clock(raw.dayEnd);
  if (dayStart) settings.dayStart = dayStart;
  if (dayEnd) settings.dayEnd = dayEnd;
  const dietary = strings(raw.dietary, 12);
  const interests = strings(raw.interests, 16);
  const mustSeePlaceIds = strings(raw.mustSeePlaceIds, 40);
  if (dietary) settings.dietary = dietary;
  if (interests) settings.interests = interests;
  if (mustSeePlaceIds) settings.mustSeePlaceIds = mustSeePlaceIds;
  if (raw.rankBySources === false) settings.rankBySources = false;
  if (raw.rankBySources === true) settings.rankBySources = true;
  if (raw.rankByVerdicts === false) settings.rankByVerdicts = false;
  if (raw.rankByVerdicts === true) settings.rankByVerdicts = true;
  if (typeof raw.credibleMinFollowers === "number" && Number.isFinite(raw.credibleMinFollowers)) {
    settings.credibleMinFollowers = Math.max(0, Math.floor(raw.credibleMinFollowers));
  }
  if (typeof raw.credibleMinViews === "number" && Number.isFinite(raw.credibleMinViews)) {
    settings.credibleMinViews = Math.max(0, Math.floor(raw.credibleMinViews));
  }
  return settings;
}

export function rankSourcesEnabled(settings: PlanSettings | null | undefined): boolean {
  return settings?.rankBySources !== false;
}

export function rankVerdictsEnabled(settings: PlanSettings | null | undefined): boolean {
  return rankSourcesEnabled(settings) && settings?.rankByVerdicts !== false;
}
