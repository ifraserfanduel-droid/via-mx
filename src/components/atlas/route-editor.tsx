"use client";

import { StoredIcon } from "@/components/icons/icon";
import { Button, Field, controlClass } from "@/components/ui";
import type { ClientMap, TripType } from "@/lib/domain/types";
import { TRIP_TYPE_CARDS } from "@/lib/trips/route";

export interface StopDraft {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  stayName: string;
}

export interface RouteDraft {
  tripType: TripType;
  arrivalPlace: string;
  arrivalDate: string;
  departurePlace: string;
  departureDate: string;
  departureTouched: boolean;
  stops: StopDraft[];
}

export function emptyStop(): StopDraft {
  return { id: crypto.randomUUID(), name: "", startDate: "", endDate: "", stayName: "" };
}

export function freshDraft(tripType: TripType = "city"): RouteDraft {
  return {
    tripType,
    arrivalPlace: "",
    arrivalDate: "",
    departurePlace: "",
    departureDate: "",
    departureTouched: false,
    stops: [emptyStop()],
  };
}

export function draftFromMap(map: ClientMap): RouteDraft {
  const brief = map.tripBrief;
  const stops =
    brief.stops && brief.stops.length > 0
      ? brief.stops.map((stop) => ({
          id: stop.id,
          name: stop.name,
          startDate: stop.startDate ?? "",
          endDate: stop.endDate ?? "",
          stayName: stop.stayName ?? "",
        }))
      : [
          {
            id: crypto.randomUUID(),
            name: map.destination ?? map.title,
            startDate: map.startDate ?? "",
            endDate: map.endDate ?? "",
            stayName: brief.stayName ?? "",
          },
        ];
  const last = stops[stops.length - 1];
  const departurePlace = brief.departure?.place ?? "";
  return {
    tripType: brief.tripType ?? (stops.length > 1 ? "multi-stop" : "city"),
    arrivalPlace: brief.arrival?.place ?? "",
    arrivalDate: brief.arrival?.date ?? "",
    departurePlace: departurePlace || last?.name || "",
    departureDate: brief.departure?.date ?? last?.endDate ?? "",
    departureTouched: Boolean(departurePlace) && departurePlace.toLowerCase() !== (last?.name ?? "").toLowerCase(),
    stops,
  };
}

export function RouteEditor({
  draft,
  onChange,
  showTypes = false,
}: {
  draft: RouteDraft;
  onChange: (draft: RouteDraft) => void;
  showTypes?: boolean;
}) {
  function commit(next: RouteDraft) {
    if (!next.departureTouched) {
      const last = [...next.stops].reverse().find((stop) => stop.name.trim());
      if (last) {
        next = {
          ...next,
          departurePlace: last.name,
          departureDate: last.endDate || last.startDate || next.departureDate,
        };
      }
    }
    onChange(next);
  }

  function updateStop(id: string, patch: Partial<StopDraft>) {
    commit({
      ...draft,
      stops: draft.stops.map((stop) => (stop.id === id ? { ...stop, ...patch } : stop)),
    });
  }

  function move(id: string, direction: -1 | 1) {
    const index = draft.stops.findIndex((stop) => stop.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= draft.stops.length) return;
    const stops = [...draft.stops];
    const [row] = stops.splice(index, 1);
    stops.splice(target, 0, row);
    commit({ ...draft, stops });
  }

  return (
    <div className="space-y-4">
      {showTypes ? (
        <div className="grid grid-cols-2 gap-2">
          {TRIP_TYPE_CARDS.map((card) => (
            <button
              key={card.id}
              type="button"
              data-trip-type={card.id}
              className={`rounded-2xl border px-3 py-2 text-left text-sm ${draft.tripType === card.id ? "border-accent bg-accent text-accent-ink" : "border-line bg-paper"}`}
              onClick={() => onChange({ ...draft, tripType: card.id })}
            >
              <StoredIcon value={card.icon} size={16} /> {card.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="rounded-2xl border border-line bg-paper px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-gold">Arrive</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_9.5rem]">
          <Field label="Place or airport">
            <input
              className={controlClass}
              value={draft.arrivalPlace}
              placeholder="Rome"
              onChange={(event) => commit({ ...draft, arrivalPlace: event.target.value })}
            />
          </Field>
          <Field label="Date">
            <input
              className={controlClass}
              type="date"
              value={draft.arrivalDate}
              onChange={(event) => commit({ ...draft, arrivalDate: event.target.value })}
            />
          </Field>
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-gold">Destinations</p>
        {draft.stops.map((stop, index) => (
          <div key={stop.id} data-route-stop-row={index + 1} className="rounded-2xl border border-line px-3 py-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-sm font-medium">{index + 1}.</p>
              <div className="flex gap-1">
                <button type="button" className="h-9 rounded-full bg-paper px-3 text-sm" aria-label="Move stop up" onClick={() => move(stop.id, -1)}>
                  Up
                </button>
                <button type="button" className="h-9 rounded-full bg-paper px-3 text-sm" aria-label="Move stop down" onClick={() => move(stop.id, 1)}>
                  Down
                </button>
                {draft.stops.length > 1 ? (
                  <button
                    type="button"
                    className="h-9 rounded-full bg-paper px-3 text-sm text-danger"
                    aria-label="Remove stop"
                    onClick={() => commit({ ...draft, stops: draft.stops.filter((item) => item.id !== stop.id) })}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            <Field label="Destination">
              <input
                className={controlClass}
                value={stop.name}
                placeholder={index === 0 ? "Rome" : "Florence"}
                onChange={(event) => updateStop(stop.id, { name: event.target.value })}
              />
            </Field>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Field label="From">
                <input className={controlClass} type="date" value={stop.startDate} onChange={(event) => updateStop(stop.id, { startDate: event.target.value })} />
              </Field>
              <Field label="Until">
                <input className={controlClass} type="date" value={stop.endDate} onChange={(event) => updateStop(stop.id, { endDate: event.target.value })} />
              </Field>
            </div>
            <div className="mt-2">
              <Field label="Hotel or stay, optional">
                <input
                  className={controlClass}
                  value={stop.stayName}
                  placeholder="Hotel de Russie"
                  onChange={(event) => updateStop(stop.id, { stayName: event.target.value })}
                />
              </Field>
            </div>
          </div>
        ))}
        <Button
          type="button"
          variant="line"
          className="w-full"
          data-add-stop
          onClick={() => commit({ ...draft, stops: [...draft.stops, emptyStop()] })}
        >
          + Add another stop
        </Button>
      </div>
      <div className="rounded-2xl border border-line bg-paper px-3 py-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-gold">Fly back / Depart from</p>
        <p className="mt-1 text-xs text-muted">Filled from the last stop until you change it. Fly into Rome, fly home from Naples.</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_9.5rem]">
          <Field label="Place or airport">
            <input
              className={controlClass}
              value={draft.departurePlace}
              placeholder="Naples"
              onChange={(event) => onChange({ ...draft, departureTouched: true, departurePlace: event.target.value })}
            />
          </Field>
          <Field label="Date">
            <input
              className={controlClass}
              type="date"
              value={draft.departureDate}
              onChange={(event) => onChange({ ...draft, departureTouched: true, departureDate: event.target.value })}
            />
          </Field>
        </div>
      </div>
    </div>
  );
}
