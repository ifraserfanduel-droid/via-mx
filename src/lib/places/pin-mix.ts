import { validateCompositionSlices, type PlaceComposition } from "@/lib/places/composition";

export const PIN_MIX_PROBLEM =
  "The place is saved, but its pin_mix was not. Use 1–3 icon slugs from the guide with whole weights that add up to 8, then call set_place_composition.";

/** The mix an assistant chose for a new pin. A bad mix is reported, never a reason to lose the place. */
export function pinMixFrom(
  slices: { key: string; weight: number }[] | null | undefined,
  reason?: string | null,
): { composition: PlaceComposition | null; problem: string | null } {
  if (!slices || slices.length === 0) return { composition: null, problem: null };
  try {
    const note = reason?.trim().slice(0, 240);
    return { composition: { slices: validateCompositionSlices(slices), source: "ai", ...(note ? { note } : {}) }, problem: null };
  } catch {
    return { composition: null, problem: PIN_MIX_PROBLEM };
  }
}
