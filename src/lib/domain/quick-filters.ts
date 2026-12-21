import { FILTER_TAGS } from "@/lib/places/taxonomy";

export const QUICK_FILTER_STORAGE_KEY = "via-mx:quick-filters";
export const QUICK_FILTER_LIMIT = 8;

export const DEFAULT_QUICK_FILTER_IDS = [
  "great-cocktails",
  "wine-bar",
  "vegan",
  "steak",
  "outdoor-seating",
] as const;

const DEFAULT_QUICK_FILTER_SNAPSHOT: string[] = [...DEFAULT_QUICK_FILTER_IDS];

const SHORT_LABELS: Record<string, string> = {
  "great-cocktails": "Cocktails",
  "wine-bar": "Wine Bar",
  vegan: "Vegan",
  steak: "Steak",
  "outdoor-seating": "Outdoor",
};

const tagById = new Map(FILTER_TAGS.map((tag) => [tag.id, tag]));
const listeners = new Set<() => void>();
let memoryIds: string[] | null = null;

function emitQuickFilters() {
  listeners.forEach((listener) => listener());
}

export function subscribeQuickFilterIds(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getQuickFilterIdsSnapshot(): string[] {
  if (memoryIds) return memoryIds;
  memoryIds = readQuickFilterIds();
  return memoryIds;
}

export function getQuickFilterIdsServerSnapshot(): string[] {
  return DEFAULT_QUICK_FILTER_SNAPSHOT;
}

export function quickFilterLabel(id: string): string {
  return SHORT_LABELS[id] ?? tagById.get(id)?.label ?? id;
}

export function sanitizeQuickFilterIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [...DEFAULT_QUICK_FILTER_SNAPSHOT];
  const chosen: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !tagById.has(item) || chosen.includes(item)) continue;
    chosen.push(item);
    if (chosen.length >= QUICK_FILTER_LIMIT) break;
  }
  return chosen.length > 0 ? chosen : [...DEFAULT_QUICK_FILTER_SNAPSHOT];
}

export function readQuickFilterIds(): string[] {
  if (typeof localStorage === "undefined") return [...DEFAULT_QUICK_FILTER_SNAPSHOT];
  try {
    const raw = localStorage.getItem(QUICK_FILTER_STORAGE_KEY);
    if (!raw) return [...DEFAULT_QUICK_FILTER_SNAPSHOT];
    return sanitizeQuickFilterIds(JSON.parse(raw) as unknown);
  } catch {
    return [...DEFAULT_QUICK_FILTER_SNAPSHOT];
  }
}

export function writeQuickFilterIds(ids: readonly string[]): string[] {
  const next = sanitizeQuickFilterIds(ids);
  memoryIds = next;
  try {
    localStorage.setItem(QUICK_FILTER_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Private mode can block storage. The in-memory selection still applies this session.
  }
  emitQuickFilters();
  return next;
}
