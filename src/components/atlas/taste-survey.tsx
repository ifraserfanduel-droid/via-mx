"use client";

import { useState } from "react";

import { ChoiceChips, toggleChip } from "@/components/atlas/choice-chips";
import { Button, Field, Modal, controlClass } from "@/components/ui";
import { buildViaMxPrompt } from "@/lib/ai/prompt-builder";
import { saveTasteAction } from "@/lib/actions/profile";
import type { AtlasBundle, UserProfile } from "@/lib/domain/types";
import {
  BUDGETS,
  COMPANIONS,
  DIETARY,
  FOOD_AND_DRINK_VIBES,
  PACES,
  emptyTaste,
  splitVibes,
} from "@/lib/profile/model";

export function TasteSurvey({
  initialCity,
  profile,
  onClose,
  onSaved,
}: {
  initialCity: string;
  profile: UserProfile;
  onClose: () => void;
  onSaved: (result: { profile: UserProfile; bundle: AtlasBundle }) => void;
}) {
  const taste = profile.tasteProfile ?? emptyTaste();
  const [step, setStep] = useState(1);
  const [city, setCity] = useState(profile.homeCity || initialCity);
  const [dietary, setDietary] = useState(taste.dietary);
  const [vibes, setVibes] = useState([...taste.foodVibe, ...taste.drinkVibe]);
  const [budget, setBudget] = useState(taste.budget);
  const [pace, setPace] = useState(taste.pace);
  const [companions, setCompanions] = useState(taste.companions);
  const [dealbreakers, setDealbreakers] = useState(taste.dealbreakers);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState<{ profile: UserProfile; bundle: AtlasBundle } | null>(null);
  const [copied, setCopied] = useState(false);

  async function finish() {
    setPending(true);
    const split = splitVibes(vibes);
    const result = await saveTasteAction({
      homeCity: city,
      taste: {
        dietary,
        foodVibe: split.foodVibe,
        drinkVibe: split.drinkVibe,
        budget,
        pace,
        companions,
        dealbreakers,
        notes: taste.notes,
      },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setReady(result.data);
    onSaved(result.data);
  }

  if (ready) {
    const prompt = buildViaMxPrompt({ profile: ready.profile, map: ready.bundle.snapshot.map });
    return (
      <Modal title="Ready" onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>Your local map for {ready.profile.homeCity} is saved. Paste this into ChatGPT, Claude, or Grok after you connect Via-MX.</p>
          <Button
            className="w-full"
            onClick={async () => {
              await navigator.clipboard.writeText(prompt);
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Ready — Copy Full AI Prompt"}
          </Button>
          <Button variant="line" className="w-full" onClick={onClose}>
            Open my Local Map
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Taste profile" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-sm text-muted">Step {step} of 3</p>
        {step === 1 ? (
          <Field label="Home city">
            <input
              className={controlClass}
              value={city}
              placeholder="Edinburgh"
              onChange={(event) => setCity(event.target.value)}
            />
          </Field>
        ) : null}
        {step === 2 ? (
          <div className="space-y-4">
            <ChoiceChips
              label="Dietary requirements"
              options={DIETARY}
              selected={dietary}
              onToggle={(option) => setDietary((current) => toggleChip(current, option, "None"))}
            />
            <ChoiceChips
              label="Food and drink"
              options={FOOD_AND_DRINK_VIBES}
              selected={vibes}
              onToggle={(option) => setVibes((current) => toggleChip(current, option))}
            />
          </div>
        ) : null}
        {step === 3 ? (
          <div className="space-y-4">
            <ChoiceChips label="Budget" options={BUDGETS} selected={budget ? [budget] : []} onToggle={setBudget} />
            <ChoiceChips label="Pace" options={PACES} selected={pace ? [pace] : []} onToggle={setPace} />
            <ChoiceChips
              label="Usual company"
              options={COMPANIONS}
              selected={companions}
              onToggle={(option) => setCompanions((current) => toggleChip(current, option))}
            />
            <Field label="Dealbreakers / notes">
              <textarea
                className={`${controlClass} h-24 py-2`}
                value={dealbreakers}
                placeholder="No tourist traps, love a lively room"
                onChange={(event) => setDealbreakers(event.target.value)}
              />
            </Field>
          </div>
        ) : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          {step > 1 ? (
            <Button variant="line" onClick={() => setStep((value) => value - 1)}>
              Back
            </Button>
          ) : null}
          {step < 3 ? (
            <Button onClick={() => setStep((value) => value + 1)} disabled={step === 1 && city.trim().length === 0}>
              Next
            </Button>
          ) : (
            <Button onClick={() => void finish()} disabled={pending}>
              {pending ? "Saving" : "Save taste profile"}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Skip for now
          </Button>
        </div>
      </div>
    </Modal>
  );
}
