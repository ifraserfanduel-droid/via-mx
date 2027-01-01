"use client";

import { CHOICE_ICONS, SETUP_STEPS as STEPS, setupHeading } from "@via-mx/shared/profile/setup";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { ChoiceChips, toggleChip } from "@/components/atlas/choice-chips";
import { ViaMxLogo } from "@/components/brand/ViaMxLogo";
import { ViaIcon } from "@/components/icons/icon";
import { Button, Field, controlClass } from "@/components/ui";
import { signOutAction } from "@/lib/actions/auth";
import { cityAtAction, finishSetupAction, startSetupAction } from "@/lib/actions/profile";
import type { AtlasBundle, UserProfile } from "@/lib/domain/types";
import {
  ACCESS_NEEDS,
  BUDGETS,
  CHILDREN,
  COMPANIONS,
  DIETARY,
  FOOD_AND_DRINK_VIBES,
  GETTING_AROUND,
  INTERESTS,
  PACES,
  splitVibes,
} from "@/lib/profile/model";

type Point = { lat: number; lng: number };

/** Fills the page until a new account has a city, so nobody lands on an empty map. */
export function Onboarding({
  profile,
  suggestedName,
  termsAccepted,
  onFinished,
}: {
  profile: UserProfile;
  suggestedName: string;
  termsAccepted: boolean;
  onFinished: (result: { profile: UserProfile; bundle: AtlasBundle }, openAt: Point) => void;
}) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(suggestedName);
  const [city, setCity] = useState(profile.homeCity ?? "");
  const [here, setHere] = useState<(Point & { city: string }) | null>(null);
  const [locating, setLocating] = useState(true);
  const [point, setPoint] = useState<Point | null>(null);
  const [agreed, setAgreed] = useState(termsAccepted);
  const [taste, setTaste] = useState(profile.tasteProfile);
  const [vibes, setVibes] = useState<string[]>([...profile.tasteProfile.foodVibe, ...profile.tasteProfile.drinkVibe]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(async () => {
    const position = await browserPosition();
    const named = position ? await cityAtAction(position) : null;
    setLocating(false);
    if (!position || !named?.ok || !named.data) return;
    setHere({ ...position, city: named.data });
    setCity(named.data);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void locate(), 0);
    return () => window.clearTimeout(timer);
  }, [locate]);

  const last = step === STEPS - 1;
  const { title, intro } = setupHeading(step, name.trim().split(/\s+/)[0] ?? "");

  async function next(toEnd: boolean) {
    setPending(true);
    setError(null);
    try {
      let middle = point;
      if (step === 0) {
        const started = await startSetupAction({ city, agreed });
        if (!started.ok) return setError(started.error);
        middle = started.data;
        setPoint(middle);
      }
      if (!last && !toEnd) return setStep(step + 1);
      const split = splitVibes(vibes);
      const saved = await finishSetupAction({
        name,
        homeCity: city,
        taste: { ...taste, foodVibe: split.foodVibe, drinkVibe: split.drinkVibe },
      });
      const openAt = here ?? middle;
      if (!saved.ok) setError(saved.error);
      else if (openAt) onFinished(saved.data, { lat: openAt.lat, lng: openAt.lng });
    } catch {
      setError("Could not save. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void next(false);
  }

  return (
    <main className="min-h-dvh bg-card px-5 py-8 text-ink" data-onboarding data-icon-mode="coloured">
      <form className="mx-auto w-full max-w-md space-y-6" onSubmit={submit}>
        <ViaMxLogo variant="stacked" markSize={56} className="mx-auto" />
        <RouteProgress step={step} />
        <header className="space-y-2">
          <h1 className="font-serif text-4xl">{title}</h1>
          <p className="text-muted">{intro}</p>
        </header>

        {step === 0 ? (
          <div className="space-y-4">
            <Field label="Your name">
              <input className={controlClass} value={name} maxLength={60} autoComplete="name" placeholder="Shown to people on your trips" onChange={(event) => setName(event.target.value)} />
            </Field>
            {locating || here ? (
              <p className="flex min-h-14 items-center gap-3 bg-paper px-4 font-semibold" aria-live="polite">
                <ViaIcon name="pin" size={26} />
                {here && !locating ? `You're in ${here.city}` : "Finding where you are…"}
              </p>
            ) : (
              <div className="space-y-2">
                <Field label="Your city">
                  <input className={controlClass} value={city} maxLength={80} placeholder="Type your city" onChange={(event) => setCity(event.target.value)} />
                </Field>
                <p className="text-sm text-muted">We couldn&apos;t get your location, so type your city instead.</p>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setLocating(true);
                    void locate();
                  }}
                >
                  Use my location
                </Button>
              </div>
            )}
            {termsAccepted ? null : (
              <label className="flex items-start gap-3 text-sm leading-6">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
                <span>
                  I agree to the{" "}
                  <a className="underline" href="/terms" target="_blank" rel="noreferrer">Terms of use</a> and have read the{" "}
                  <a className="underline" href="/privacy" target="_blank" rel="noreferrer">Privacy policy</a>.
                </span>
              </label>
            )}
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-5">
            <ChoiceChips label="Favourite spots" icons={CHOICE_ICONS} options={FOOD_AND_DRINK_VIBES} selected={vibes} onToggle={(option) => setVibes((current) => toggleChip(current, option))} />
            <ChoiceChips label="Any food needs?" icons={CHOICE_ICONS} options={DIETARY} selected={taste.dietary} onToggle={(option) => setTaste({ ...taste, dietary: toggleChip(taste.dietary, option, "None") })} />
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <ChoiceChips label="I'm into" icons={CHOICE_ICONS} options={INTERESTS} selected={taste.interests} onToggle={(option) => setTaste({ ...taste, interests: toggleChip(taste.interests, option) })} />
            <ChoiceChips label="Budget" options={BUDGETS} selected={taste.budget ? [taste.budget] : []} onToggle={(budget) => setTaste({ ...taste, budget })} />
            <ChoiceChips label="Pace" options={PACES} selected={taste.pace ? [taste.pace] : []} onToggle={(pace) => setTaste({ ...taste, pace })} />
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-5">
            <ChoiceChips label="Usually with" icons={CHOICE_ICONS} options={COMPANIONS} selected={taste.companions} onToggle={(option) => setTaste({ ...taste, companions: toggleChip(taste.companions, option) })} />
            <ChoiceChips label="Any children with you?" options={CHILDREN} selected={taste.children} onToggle={(option) => setTaste({ ...taste, children: toggleChip(taste.children, option, "No children") })} />
            <ChoiceChips label="Getting around" icons={CHOICE_ICONS} options={GETTING_AROUND} selected={taste.gettingAround} onToggle={(option) => setTaste({ ...taste, gettingAround: toggleChip(taste.gettingAround, option) })} />
            <ChoiceChips label="Anything to plan around?" options={ACCESS_NEEDS} selected={taste.accessNeeds} onToggle={(option) => setTaste({ ...taste, accessNeeds: toggleChip(taste.accessNeeds, option) })} />
            <p className="text-sm text-muted">Only your own AI sees this last one, never other people on a trip.</p>
          </div>
        ) : null}

        {error ? <p className="text-sm text-danger" role="alert">{error}</p> : null}
        <div className="sticky bottom-0 flex gap-3 bg-card py-3">
          {step > 0 && !last ? (
            <button type="button" data-open-map-now disabled={pending} onClick={() => void next(true)} className="h-12 flex-1 border border-accent font-semibold text-accent disabled:cursor-not-allowed disabled:opacity-50">
              Open my map now
            </button>
          ) : null}
          <button type="submit" disabled={pending || locating || !city.trim() || !agreed} className="h-12 flex-1 bg-accent font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-50">
            {pending ? "One moment…" : last ? "Open my map" : "Next"}
          </button>
        </div>
        <div>
          {step === 0 ? (
            <Button variant="ghost" disabled={pending} onClick={() => void signOutAction()}>Sign out</Button>
          ) : (
            <Button variant="ghost" disabled={pending} onClick={() => setStep(step - 1)}>Back</Button>
          )}
        </div>
      </form>
    </main>
  );
}

function browserPosition(): Promise<Point | null> {
  if (!navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) =>
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve(null),
      { maximumAge: 600_000, timeout: 12_000 },
    ),
  );
}

/** Setup drawn as a short trip: a pin moves from stop to stop and ends at your map. */
function RouteProgress({ step }: { step: number }) {
  const at = `${(step / STEPS) * 100}%`;
  return (
    <div className="relative mr-7 h-12" role="img" aria-label={`Step ${step + 1} of ${STEPS}`}>
      <div className="absolute inset-x-3 bottom-2 h-1 bg-line" />
      <div className="absolute bottom-2 left-3 h-1 bg-accent transition-[width] duration-500 motion-reduce:transition-none" style={{ width: at }} />
      {Array.from({ length: STEPS }, (_, index) => (
        <div key={index} className={`absolute bottom-1 ml-2 h-3 w-3 ${index <= step ? "bg-accent" : "bg-line"}`} style={{ left: `${(index / STEPS) * 100}%` }} />
      ))}
      <ViaIcon name="map" size={28} className="absolute -right-7 bottom-0" />
      <div className="absolute bottom-4 transition-[left] duration-500 motion-reduce:transition-none" style={{ left: at }}>
        <ViaIcon name="pin" size={28} />
      </div>
    </div>
  );
}
