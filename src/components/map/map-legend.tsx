import { ViaIcon } from "@/components/icons/icon";
import { iconLabel, resolveIconKey } from "@/lib/icons/catalog";
import { presentSlices } from "@/lib/icons/present";
import { placePinView } from "@/lib/places/pin-view";
import type { ListRecord, PlaceRecord } from "@/lib/domain/types";

export function MapLegend({
  places,
  lists,
  countryCode,
  className = "",
}: {
  places: PlaceRecord[];
  lists: ListRecord[];
  countryCode?: string | null;
  className?: string;
}) {
  const listById = new Map(lists.map((list) => [list.id, list]));
  const counts = new Map<string, number>();
  for (const place of places) {
    const view = placePinView(place, listById.get(place.listId), { countryCode: countryCode ?? null });
    for (const slice of presentSlices(view.slices)) {
      counts.set(slice.key, (counts.get(slice.key) ?? 0) + slice.weight);
    }
  }
  const keys = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([key]) => key);
  if (keys.length === 0) return null;
  return (
    <div
      className={`pointer-events-none flex max-w-[15rem] flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl bg-card/92 px-2.5 py-1.5 text-[11px] font-medium text-ink shadow-sm backdrop-blur ${className}`}
      data-map-legend
    >
      {keys.map((key) => {
        const name = resolveIconKey(key);
        return (
          <span key={key} className="inline-flex items-center gap-1">
            <ViaIcon name={name} size={14} title={iconLabel(name)} />
            {iconLabel(name)}
          </span>
        );
      })}
    </div>
  );
}
