"use client";

import { useState } from "react";

import { ViaIcon } from "@/components/icons/icon";
import { resolveIconKey } from "@/lib/icons/catalog";
import { Button } from "@/components/ui";
import { updatePlaceAction, type ActionResult } from "@/lib/actions/atlas";
import type { AtlasBundle, PlaceRecord } from "@/lib/domain/types";
import { addSlice, bumpSlice, effectiveComposition, type CompositionSlice } from "@/lib/places/composition";
import { localizeComposition, resolveEmoji, type MapEmojiContext } from "@/lib/places/locale";
import { PIN_ICONS, iconLabel } from "@/lib/places/taxonomy";

export function CompositionEditor({
  place,
  context,
  readOnly,
  pending,
  onCommit,
}: {
  place: PlaceRecord;
  context: MapEmojiContext;
  readOnly?: boolean;
  pending?: boolean;
  onCommit?: (result: Promise<ActionResult<AtlasBundle>>) => void;
}) {
  const stored = effectiveComposition(place);
  const [placeId, setPlaceId] = useState(place.id);
  const [slices, setSlices] = useState<CompositionSlice[]>(stored?.slices ?? []);
  const [picking, setPicking] = useState(false);
  if (placeId !== place.id) {
    setPlaceId(place.id);
    setSlices(effectiveComposition(place)?.slices ?? []);
    setPicking(false);
  }
  const shown = localizeComposition(slices.length ? { slices, source: "user" } : null, place, context);
  const source = place.composition?.source;
  const sourceLabel = source === "user" ? "Your mix" : source === "ai" ? "Set by assistant" : "Suggested";
  const legend = shown.map((slice) => `${sliceCaption(slice.labelKey, place.name)} ${slice.weight}/8`).join(" · ");

  function save(next: CompositionSlice[]) {
    setSlices(next);
    onCommit?.(
      updatePlaceAction(place.mapId, place.id, {
        composition: { slices: next, source: "user" },
      }),
    );
  }

  return (
    <div className="rounded-2xl bg-paper px-3 py-2" data-composition={place.name}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pin mix · {sourceLabel}</p>
      <p className="mt-1 text-sm" data-composition-legend>
        <span className="inline-flex flex-wrap items-center gap-1">
          {shown.map((slice) => (
            <ViaIcon key={slice.key} name={resolveIconKey(slice.key)} size={16} title={sliceCaption(slice.labelKey, place.name)} />
          ))}
          {legend || "One icon"}
        </span>
      </p>
      {readOnly ? null : (
        <div className="mt-2 space-y-1">
          {slices.map((slice) => {
            const choice = resolveEmoji(slice.key, context, place);
            return (
              <div key={slice.key} className="flex items-center justify-between gap-2 text-sm">
                <span>
                  <ViaIcon name={resolveIconKey(choice.key)} size={16} /> {sliceCaption(choice.key, place.name)} {slice.weight}/8
                </span>
                <span className="flex gap-1">
                  <button type="button" className="h-7 w-7 rounded-full bg-card text-base" aria-label={`Less ${slice.key}`} disabled={pending} onClick={() => save(bumpSlice(slices, slice.key, -1))}>
                    −
                  </button>
                  <button type="button" className="h-7 w-7 rounded-full bg-card text-base" aria-label={`More ${slice.key}`} disabled={pending} onClick={() => save(bumpSlice(slices, slice.key, 1))}>
                    +
                  </button>
                </span>
              </div>
            );
          })}
          {picking ? (
            <div className="flex max-h-36 flex-wrap gap-1 overflow-y-auto pt-1">
              {PIN_ICONS.filter((icon) => !slices.some((slice) => slice.key === icon.id)).map((icon) => (
                <button
                  key={icon.id}
                  type="button"
                  className="rounded-full bg-card px-2 py-1 text-xs"
                  onClick={() => {
                    const next = addSlice(slices, icon.id);
                    setPicking(false);
                    if (next !== slices) save(next);
                  }}
                >
                  <ViaIcon name={resolveIconKey(icon.id)} size={14} /> {icon.label}
                </button>
              ))}
            </div>
          ) : (
            <Button variant="clay" className="mt-1" disabled={pending || slices.length >= 3} onClick={() => setPicking(true)}>
              Add a slice
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function sliceCaption(key: string, name: string): string {
  if (key === "pub" && /taproom|brewery|brewpub/i.test(name)) return "Taproom";
  if (key === "restaurant") return "Food";
  return iconLabel(key);
}
