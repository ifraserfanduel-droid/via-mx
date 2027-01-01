"use client";

import type { SavedPlace } from "@via-mx/shared/domain/trip-places";
import { useEffect, useState } from "react";

import { StoredIcon } from "@/components/icons/icon";
import { Button, Modal } from "@/components/ui";
import { addSavedPlacesAction, savedPlacesForTripAction, type ActionResult } from "@/lib/actions/atlas";
import type { AtlasBundle, AtlasSnapshot } from "@/lib/domain/types";

/** Your saved places near the open trip that it doesn't use yet. */
export function useSavedNearby(snapshot: AtlasSnapshot | null, canAdd: boolean): { tripId: string; places: SavedPlace[] } | null {
  const tripId = canAdd && snapshot?.linksPlaces ? snapshot.map.id : null;
  const used = snapshot?.places.map((place) => place.id).join() ?? "";
  const route = JSON.stringify(snapshot?.map.tripBrief.stops ?? []);
  const [found, setFound] = useState<{ tripId: string; places: SavedPlace[] } | null>(null);
  useEffect(() => {
    if (!tripId) return;
    let open = true;
    void savedPlacesForTripAction(tripId).then((result) => {
      if (open && result.ok) setFound({ tripId, places: result.data });
    });
    return () => {
      open = false;
    };
  }, [tripId, used, route]);
  return found && found.tripId === tripId ? found : null;
}

export function SavedNearby({ count, onOpen }: { count: number; onOpen: () => void }) {
  return (
    <div className="m-4 mb-0 flex items-center justify-between gap-3 border border-line bg-paper p-3" data-saved-nearby={count}>
      <p className="text-sm font-medium">{nearbyLabel(count)}</p>
      <Button variant="solid" className="shrink-0" onClick={onOpen}>
        Choose
      </Button>
    </div>
  );
}

export function SavedPlacesDialog({
  tripId,
  places,
  pending,
  onCommit,
  onClose,
}: {
  tripId: string;
  places: SavedPlace[];
  pending: boolean;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());

  function toggle(id: string) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  }

  function add() {
    onCommit(addSavedPlacesAction(tripId, chosen.size > 0 ? [...chosen] : places.map((place) => place.id)));
    onClose();
  }

  return (
    <Modal title="Your saved places" onClose={onClose}>
      <div data-saved-places>
        <p className="text-sm text-muted">{nearbyLabel(places.length)}. Tick the ones you want on this trip. They stay in your city too.</p>
        <ul className="my-3 max-h-[50dvh] divide-y divide-line overflow-y-auto">
          {places.map((place) => (
            <li key={place.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                <input type="checkbox" className="h-5 w-5 shrink-0" checked={chosen.has(place.id)} onChange={() => toggle(place.id)} />
                <StoredIcon value={place.icon} size={20} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{place.name}</span>
                  <span className="block truncate text-xs text-muted">{[place.list, place.city].filter(Boolean).join(" · ")}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <Button className="flex-1" data-add-saved disabled={pending} onClick={add}>
            {addLabel(chosen.size, places.length)}
          </Button>
          <Button variant="line" onClick={onClose}>
            Not now
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function nearbyLabel(count: number): string {
  return count === 1 ? "You have 1 saved place near here" : `You have ${count} saved places near here`;
}

function addLabel(chosen: number, total: number): string {
  if (chosen === 0) return total === 1 ? "Add it" : `Add all ${total}`;
  return chosen === 1 ? "Add 1 place" : `Add ${chosen} places`;
}
