import { effectiveComposition, type PlaceComposition } from "@/lib/places/composition";
import { localizeComposition, type MapEmojiContext, type ResolvedSlice } from "@/lib/places/locale";
import { pinArt } from "@/lib/places/pin-art";
import { placePinEmoji } from "@/lib/places/taxonomy";

export interface PinView {
  composition: PlaceComposition | null;
  slices: ResolvedSlice[];
  emoji: string;
  recipe: string;
  art: string | null;
  artUrl: string | null;
}

export function pinProps(
  place: { name?: string | null; icon: string | null; tags?: string[] | null; composition?: PlaceComposition | null },
  list: { emoji: string } | null | undefined,
  countryCode: string | null,
): { emoji: string; art: string | null; recipe: string } {
  const view = placePinView(place, list, { countryCode });
  return { emoji: view.emoji, art: view.art, recipe: view.recipe };
}

export function placePinView(
  place: { name?: string | null; icon: string | null; tags?: string[] | null; composition?: PlaceComposition | null },
  list: { emoji: string } | null | undefined,
  context: MapEmojiContext,
): PinView {
  const composition = effectiveComposition(place);
  const slices = localizeComposition(composition, place, context).filter((slice) => slice.weight > 0);
  const art = pinArt(slices);
  const emoji = slices.length === 1 ? slices[0].emoji : slices[0]?.emoji ?? placePinEmoji(place, list);
  return {
    composition,
    slices,
    emoji: slices.length <= 1 ? emoji : slices[0]?.emoji ?? emoji,
    recipe: slices.map((slice) => `${slice.key}:${slice.weight}`).join(","),
    art: art?.svg ?? null,
    artUrl: art?.url ?? null,
  };
}
