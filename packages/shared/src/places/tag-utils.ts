export function normalizeTagSlug(value: string): string | null {
  const slug = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || null;
}

export function normalizeTags(tags: readonly string[] | undefined, max = 16): string[] {
  const chosen: string[] = [];
  for (const tag of tags ?? []) {
    const slug = normalizeTagSlug(tag);
    if (!slug || chosen.includes(slug)) continue;
    chosen.push(slug);
    if (chosen.length >= max) break;
  }
  return chosen;
}

/** Icon keys use the same slug grammar as tags; full catalog check stays on web. */
export function normalizeIconSlug(value: string | null | undefined): string | null {
  if (value == null) return null;
  const slug = normalizeTagSlug(value);
  if (!slug) return null;
  return slug;
}

export function toPriceLevel(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 4) return value;
  if (typeof value !== "string") return null;
  const key = value.trim();
  const named: Record<string, number> = {
    PRICE_LEVEL_INEXPENSIVE: 1,
    $: 1,
    "1": 1,
    PRICE_LEVEL_MODERATE: 2,
    $$: 2,
    "2": 2,
    PRICE_LEVEL_EXPENSIVE: 3,
    $$$: 3,
    "3": 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
    $$$$: 4,
    "4": 4,
  };
  return named[key] ?? null;
}