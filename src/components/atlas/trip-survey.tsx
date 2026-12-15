"use client";

import { useState } from "react";

import { ChoiceChips, toggleChip } from "@/components/atlas/choice-chips";
import { draftFromMap, emptyStop, freshDraft, RouteEditor, type RouteDraft } from "@/components/atlas/route-editor";
import { StoredIcon } from "@/components/icons/icon";
import { Button, Field, Modal, controlClass } from "@/components/ui";
import { planTripAction, saveTripRouteAction } from "@/lib/actions/profile";
import type { AtlasBundle, ClientMap, TripType, UserProfile } from "@/lib/domain/types";
import { BUDGETS, DIETARY, PACES, TRAVEL_PARTIES, TRIP_VIBES, emptyTaste, joinList } from "@/lib/profile/model";
import { TRIP_TYPE_CARDS } from "@/lib/trips/route";

export function TripSurvey({
  profile,
  onClose,
  onCreated,
}: {
  profile: UserProfile;
  onClose: () => void;
  onCreated: (bundle: AtlasBundle) => void;
}) {
  const taste = profile.tasteProfile ?? emptyTaste();
  const [step, setStep] = useState<1 | 2>(1);
  const [draft, setDraft] = useState<RouteDraft>(freshDraft());
  const [vibes, setVibes] = useState<string[]>([]);
  const [party, setParty] = useState("");
  const [mustDos, setMustDos] = useState("");
  const [tweak, setTweak] = useState(false);
  const [dietary, setDietary] = useState(taste.dietary);
  const [budget, setBudget] = useState(taste.budget);
  const [pace, setPace] = useState(taste.pace);
  const [extraNotes, setExtraNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const chosen = TRIP_TYPE_CARDS.find((card) => card.id === draft.tripType);

  function chooseType(tripType: TripType) {
    setDraft((current) => {
      const stops = tripType === "multi-stop" && current.stops.length < 2 ? [...current.stops, emptyStop()] : current.stops;
      return { ...current, tripType, stops };
    });
    setStep(2);
  }

  async function create() {
    setPending(true);
    const result = await planTripAction(payload(draft, { vibes, party, mustDos, tweak, dietary, budget, pace, extraNotes, taste }));
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onCreated(result.data.bundle);
  }

  const named = draft.stops.some((stop) => stop.name.trim());

  return (
    <Modal title="Plan a trip" onClose={onClose}>
      {step === 1 ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">What kind of trip is this?</p>
          <div className="grid grid-cols-2 gap-2">
            {TRIP_TYPE_CARDS.map((card) => (
              <button
                key={card.id}
                type="button"
                data-trip-type={card.id}
                className="rounded-2xl border border-line bg-paper px-3 py-3 text-left hover:border-ink"
                onClick={() => chooseType(card.id)}
              >
                <StoredIcon value={card.icon} size={22} />
                <span className="mt-1 block text-sm font-medium">{card.label}</span>
                <span className="mt-0.5 block text-xs text-muted">{card.hint}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {chosen ? <StoredIcon value={chosen.icon} size={16} /> : null} {chosen?.label}
            </p>
            <button type="button" className="text-sm text-sea" onClick={() => setStep(1)}>
              Change type
            </button>
          </div>
          <RouteEditor draft={draft} onChange={setDraft} />
          <div className="rounded-2xl bg-paper px-3 py-3 text-sm">
            <p className="font-medium">Using your taste profile</p>
            <p className="mt-1 text-muted">
              {joinList(taste.dietary, "No dietary note")} · {joinList([...taste.foodVibe, ...taste.drinkVibe], "Any vibe")} · {taste.budget || "Any budget"}
            </p>
            <button type="button" className="mt-2 text-sea" onClick={() => setTweak((value) => !value)}>
              {tweak ? "Use my usual taste" : "Tweak for this trip"}
            </button>
          </div>
          {tweak ? (
            <div className="space-y-4">
              <ChoiceChips
                label="Dietary for this trip"
                options={DIETARY}
                selected={dietary}
                onToggle={(option) => setDietary((current) => toggleChip(current, option, "None"))}
              />
              <ChoiceChips label="Budget" options={BUDGETS} selected={budget ? [budget] : []} onToggle={setBudget} />
              <ChoiceChips label="Pace" options={PACES} selected={pace ? [pace] : []} onToggle={setPace} />
              <Field label="Extra notes">
                <textarea className={`${controlClass} h-20 py-2`} value={extraNotes} onChange={(event) => setExtraNotes(event.target.value)} />
              </Field>
            </div>
          ) : null}
          <ChoiceChips label="Trip vibe" options={TRIP_VIBES} selected={vibes} onToggle={(option) => setVibes((current) => toggleChip(current, option))} />
          <ChoiceChips label="Who is going" options={TRAVEL_PARTIES} selected={party ? [party] : []} onToggle={setParty} />
          <Field label="Must-dos and special requests">
            <textarea className={`${controlClass} h-20 py-2`} value={mustDos} onChange={(event) => setMustDos(event.target.value)} />
          </Field>
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <Button type="submit" className="w-full" data-create-trip disabled={pending || !named}>
            {pending ? "Creating" : "Create trip"}
          </Button>
        </form>
      )}
    </Modal>
  );
}

export function EditRoute({
  map,
  onClose,
  onSaved,
}: {
  map: ClientMap;
  onClose: () => void;
  onSaved: (bundle: AtlasBundle) => void;
}) {
  const [draft, setDraft] = useState<RouteDraft>(() => draftFromMap(map));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const brief = map.tripBrief;

  async function save() {
    setPending(true);
    const result = await saveTripRouteAction(map.id, {
      ...routeFields(draft),
      tripVibe: brief.tripVibe ?? [],
      travelParty: brief.travelParty ?? "",
      mustDos: brief.mustDos ?? "",
      budget: brief.budget ?? "",
      pace: brief.pace ?? "",
      dietaryOverride: brief.dietaryOverride ?? [],
      extraNotes: brief.extraNotes ?? "",
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onSaved(result.data.bundle);
  }

  return (
    <Modal title="Edit route" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <RouteEditor draft={draft} onChange={setDraft} showTypes />
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending || !draft.stops.some((stop) => stop.name.trim())}>
          {pending ? "Saving" : "Save route"}
        </Button>
      </form>
    </Modal>
  );
}

function routeFields(draft: RouteDraft) {
  return {
    tripType: draft.tripType,
    arrival: { place: draft.arrivalPlace, date: draft.arrivalDate || undefined },
    departure: { place: draft.departurePlace, date: draft.departureDate || undefined },
    stops: draft.stops.map((stop) => ({
      id: stop.id,
      name: stop.name,
      startDate: stop.startDate || undefined,
      endDate: stop.endDate || undefined,
      stayName: stop.stayName,
    })),
    startDate: draft.arrivalDate || draft.stops.find((stop) => stop.startDate)?.startDate,
    endDate: draft.departureDate || [...draft.stops].reverse().find((stop) => stop.endDate)?.endDate,
  };
}

function payload(
  draft: RouteDraft,
  extras: {
    vibes: string[];
    party: string;
    mustDos: string;
    tweak: boolean;
    dietary: string[];
    budget: string;
    pace: string;
    extraNotes: string;
    taste: UserProfile["tasteProfile"];
  },
) {
  return {
    ...routeFields(draft),
    tripVibe: extras.vibes,
    travelParty: extras.party,
    mustDos: extras.mustDos,
    budget: extras.tweak ? extras.budget : extras.taste.budget,
    pace: extras.tweak ? extras.pace : extras.taste.pace,
    dietaryOverride: extras.tweak ? extras.dietary : [],
    extraNotes: extras.tweak ? extras.extraNotes : "",
  };
}
