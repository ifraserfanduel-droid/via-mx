import type { PlaceComposition } from "./composition";
import { effectiveComposition } from "./composition";
import { resolveIconKey } from "../icons/catalog";
import { localizeComposition, type MapEmojiContext, type ResolvedSlice } from "./locale";

export interface PinView {
  composition: PlaceComposition | null;
  slices: ResolvedSlice[];
  icon: string;
  recipe: string;
}

export function pinProps(
  place: { name?: string | null; icon: string | null; tags?: string[] | null; composition?: PlaceComposition | null },
  list: { emoji: string } | null | undefined,
  countryCode: string | null,
): { slices: ResolvedSlice[]; recipe: string; icon: string } {
  const view = placePinView(place, list, { countryCode });
  return { slices: view.slices, recipe: view.recipe, icon: view.icon };
}

export function placePinView(
  place: { name?: string | null; icon: string | null; tags?: string[] | null; composition?: PlaceComposition | null },
  list: { emoji: string } | null | undefined,
  context: MapEmojiContext,
): PinView {
  const composition = effectiveComposition(place);
  const slices = localizeComposition(composition, place, context).filter((slice) => slice.weight > 0);
  const icon = slices[0]?.key ?? resolveIconKey(list?.emoji, "pin");
  return {
    composition,
    slices: slices.length > 0 ? slices : [{ key: icon, labelKey: icon, weight: 8 }],
    icon,
    recipe: slices.map((slice) => `${slice.key}:${slice.weight}`).join(","),
  };
}
