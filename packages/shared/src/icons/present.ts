/** Eighths. A 1/8 wedge is too narrow for a glyph, so it folds into the largest slice. */
export const MIN_SLICE_WEIGHT = 2;
export const MAX_PIN_SLICES = 3;

export interface WeightedSlice {
  key: string;
  weight: number;
}

export function presentSlices<T extends WeightedSlice>(slices: readonly T[]): T[] {
  const merged = new Map<string, T>();
  for (const slice of slices) {
    if (slice.weight <= 0) continue;
    const current = merged.get(slice.key);
    if (current) current.weight += slice.weight;
    else merged.set(slice.key, { ...slice });
  }
  const items = [...merged.values()].sort((a, b) => b.weight - a.weight || a.key.localeCompare(b.key));
  while (items.length > MAX_PIN_SLICES) {
    const small = items.pop();
    if (!small) break;
    items[0].weight += small.weight;
  }
  while (items.length > 1 && items.some((slice) => slice.weight < MIN_SLICE_WEIGHT)) {
    let smallAt = 0;
    for (let index = 1; index < items.length; index += 1) {
      if (items[index].weight < items[smallAt].weight) smallAt = index;
    }
    const [small] = items.splice(smallAt, 1);
    if (!small) break;
    let hostAt = 0;
    for (let index = 1; index < items.length; index += 1) {
      if (items[index].weight > items[hostAt].weight) hostAt = index;
    }
    items[hostAt].weight += small.weight;
    items.sort((a, b) => b.weight - a.weight || a.key.localeCompare(b.key));
  }
  return items;
}
