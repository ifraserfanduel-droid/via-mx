"use client";

import { useEffect, useState } from "react";

import { ChoiceChips, toggleChip } from "@/components/atlas/choice-chips";
import { PasteMessageCard } from "@/components/atlas/paste-card";
import { Button, Field, Modal, controlClass } from "@/components/ui";
import { AI_GUIDE_URL } from "@/lib/ai/guide";
import { guessPlatform } from "@/lib/ai/platforms";
import { buildViaMxPrompt } from "@/lib/ai/prompt-builder";
import { listConnectedAppsAction, type ConnectedApp } from "@/lib/actions/oauth-apps";
import { planTripAction } from "@/lib/actions/profile";
import type { AtlasBundle, UserProfile } from "@/lib/domain/types";
import { BUDGETS, DIETARY, PACES, TRAVEL_PARTIES, TRIP_VIBES, emptyTaste, joinList } from "@/lib/profile/model";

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
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [stay, setStay] = useState("");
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
  const [ready, setReady] = useState<AtlasBundle | null>(null);
  const [copied, setCopied] = useState(false);
  const [apps, setApps] = useState<ConnectedApp[]>([]);

  useEffect(() => {
    if (!ready) return;
    void listConnectedAppsAction().then((result) => {
      if (result.ok) setApps(result.data);
    });
  }, [ready]);

  async function create() {
    setPending(true);
    const result = await planTripAction({
      destination,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      stay,
      tripVibe: vibes,
      travelParty: party,
      mustDos,
      budget: tweak ? budget : taste.budget,
      pace: tweak ? pace : taste.pace,
      dietaryOverride: tweak ? dietary : [],
      extraNotes: tweak ? extraNotes : "",
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setReady(result.data.bundle);
    onCreated(result.data.bundle);
  }

  if (ready) {
    const prompt = buildViaMxPrompt({ profile, map: ready.snapshot.map });
    const connected = apps.map((app) => guessPlatform(app.clientName)).find((platform) => platform !== null) ?? null;
    return (
      <Modal title={connected ? "Paste this into a new chat" : "Your trip is ready"} onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>{ready.snapshot.map.title} is on your map.</p>
          {connected ? (
            <PasteMessageCard
              platform={connected}
              prompt={prompt}
              copied={copied}
              onCopy={async () => {
                await navigator.clipboard.writeText(prompt);
                setCopied(true);
              }}
            />
          ) : (
            <>
              <p className="rounded-2xl bg-paper px-3 py-3 leading-6">{prompt}</p>
              <Button
                className="w-full"
                onClick={async () => {
                  await navigator.clipboard.writeText(prompt);
                  setCopied(true);
                }}
              >
                {copied ? "Copied" : "Copy message"}
              </Button>
              <a href={AI_GUIDE_URL} target="_blank" rel="noreferrer" className="inline-block text-xs text-sea">
                View the full AI manual
              </a>
            </>
          )}
          <Button variant="line" className="w-full" onClick={onClose}>
            Open Trip Map
          </Button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Plan a trip" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void create();
        }}
      >
        <div className="rounded-2xl bg-paper px-3 py-3 text-sm">
          <p className="font-medium">Using your taste profile</p>
          <p className="mt-1 text-muted">
            {joinList(taste.dietary, "No dietary note")} · {joinList([...taste.foodVibe, ...taste.drinkVibe], "Any vibe")} ·{" "}
            {taste.budget || "Any budget"}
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
        <Field label="Destination">
          <input className={controlClass} required value={destination} placeholder="Tulum, Mexico" onChange={(event) => setDestination(event.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Start">
            <input className={controlClass} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </Field>
          <Field label="End">
            <input className={controlClass} type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </Field>
        </div>
        <Field label="Where are you staying?">
          <input
            className={controlClass}
            value={stay}
            placeholder="Papaya Playa Project, Tulum Beach"
            onChange={(event) => setStay(event.target.value)}
          />
        </Field>
        <ChoiceChips label="Trip vibe" options={TRIP_VIBES} selected={vibes} onToggle={(option) => setVibes((current) => toggleChip(current, option))} />
        <ChoiceChips label="Who is going" options={TRAVEL_PARTIES} selected={party ? [party] : []} onToggle={setParty} />
        <Field label="Must-dos and special requests">
          <textarea className={`${controlClass} h-24 py-2`} value={mustDos} onChange={(event) => setMustDos(event.target.value)} />
        </Field>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending || destination.trim().length === 0}>
          {pending ? "Creating" : "Create trip"}
        </Button>
      </form>
    </Modal>
  );
}
