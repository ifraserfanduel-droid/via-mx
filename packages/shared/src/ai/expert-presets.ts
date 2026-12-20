import type { PlaybookSlug } from "./playbook-slugs";

export type ExpertPreset = {
  slug: PlaybookSlug;
  shortLabel: string;
  description: string;
  icon: string;
};

/** Expert presets surfaced in the mobile Ask AI UI (each slug must exist in playbooks). */
export const MOBILE_EXPERT_PRESETS: ExpertPreset[] = [
  {
    slug: "michelin-dining",
    shortLabel: "Michelin & fine dining",
    description: "Stars, Bib Gourmand, and rooms worth booking.",
    icon: "fine-dining",
  },
  {
    slug: "hidden-gems",
    shortLabel: "Hidden gems",
    description: "Neighborhood favorites that feel discovered.",
    icon: "hidden-gem",
  },
  {
    slug: "cocktail-and-wine",
    shortLabel: "Cocktails & wine",
    description: "Serious about the glass.",
    icon: "cocktail-bar",
  },
  {
    slug: "museums-and-culture",
    shortLabel: "Museums & culture",
    description: "Galleries, exhibits, and slower afternoons.",
    icon: "museum",
  },
  {
    slug: "family-and-kids",
    shortLabel: "Kid-friendly",
    description: "Easier days with room to breathe.",
    icon: "kid-friendly",
  },
];