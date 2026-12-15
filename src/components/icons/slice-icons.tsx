import { ViaIcon } from "@/components/icons/icon";
import { iconLabel, resolveIconKey } from "@/lib/icons/catalog";
import { presentSlices, type WeightedSlice } from "@/lib/icons/present";

export function SliceIcons({ slices, size = 16 }: { slices: readonly WeightedSlice[]; size?: number }) {
  const shown = presentSlices(slices);
  const keys = shown.length > 0 ? shown : [{ key: "pin", weight: 8 }];
  return (
    <span className="inline-flex items-center gap-0.5 align-middle">
      {keys.map((slice) => {
        const name = resolveIconKey(slice.key);
        return <ViaIcon key={`${slice.key}-${slice.weight}`} name={name} size={size} title={iconLabel(name)} />;
      })}
    </span>
  );
}
