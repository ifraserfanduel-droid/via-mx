/** Canonical Via-MX playbook slugs (public at /playbooks/{slug}.md). Keep in sync with src/lib/ai/playbooks.ts */
export const PLAYBOOK_SLUGS = [
  "michelin-dining",
  "cocktail-and-wine",
  "bars",
  "cuisine-hunt",
  "hidden-gems",
  "date-night",
  "coffee-and-bakeries",
  "vegan-and-plant",
  "multi-stop-trip",
  "weekend-itinerary",
  "near-my-stay",
  "rainy-day",
  "authentic-local",
  "museums-and-culture",
  "family-and-kids",
  "fill-filtered-spots",
] as const;

export type PlaybookSlug = (typeof PLAYBOOK_SLUGS)[number];

export function isPlaybookSlug(slug: string): slug is PlaybookSlug {
  return (PLAYBOOK_SLUGS as readonly string[]).includes(slug.trim().toLowerCase());
}