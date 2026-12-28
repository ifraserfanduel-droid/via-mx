"use client";

import { useEffect, useState } from "react";

import { ChoiceChips, toggleChip } from "@/components/atlas/choice-chips";
import { PasteMessageCard } from "@/components/atlas/paste-card";
import { IconTile } from "@/components/icons/icon";
import { Button, Field, Modal, controlClass } from "@/components/ui";
import { AI_GUIDE_URL } from "@/lib/ai/guide";
import { guessPlatform } from "@/lib/ai/platforms";
import { buildViaMxPrompt } from "@/lib/ai/prompt-builder";
import { listConnectedAppsAction, type ConnectedApp } from "@/lib/actions/oauth-apps";
import { saveIconModeAction, saveTasteAction } from "@/lib/actions/profile";
import { applyIconMode, readStoredIconMode, type IconMode } from "@/lib/icons/mode";
import { applyUiTheme, readStoredUiTheme } from "@/lib/theme/mode";
import { PALETTES } from "@via-mx/shared/theme";
import { UI_THEME_CHOICES, UI_THEME_LABELS, type UiTheme } from "@via-mx/shared/theme/mode";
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
  emptyTaste,
  splitVibes,
} from "@/lib/profile/model";

const STEPS = 4;

const PRIVACY = [
  { id: "notes", label: "Notes" },
  { id: "dealbreakers", label: "Dealbreakers" },
  { id: "mustHaves", label: "Must-haves" },
  { id: "companions", label: "Usual company" },
] as const;

export function TasteSurvey({
  initialCity,
  profile,
  mode = "onboarding",
  accountMode = "demo",
  onClose,
  onSaved,
  onIconMode,
}: {
  initialCity: string;
  profile: UserProfile;
  mode?: "onboarding" | "edit";
  accountMode?: "demo" | "supabase";
  onClose: () => void;
  onSaved: (result: { profile: UserProfile; bundle: AtlasBundle }) => void;
  onIconMode?: (mode: IconMode) => void;
}) {
  const taste = profile.tasteProfile ?? emptyTaste();
  const editing = mode === "edit";
  const [step, setStep] = useState(1);
  const [city, setCity] = useState(profile.homeCity || initialCity);
  const [dietary, setDietary] = useState(taste.dietary);
  const [vibes, setVibes] = useState([...taste.foodVibe, ...taste.drinkVibe]);
  const [interests, setInterests] = useState(taste.interests ?? []);
  const [mustHaves, setMustHaves] = useState(taste.mustHaves ?? "");
  const [budget, setBudget] = useState(taste.budget);
  const [pace, setPace] = useState(taste.pace);
  const [companions, setCompanions] = useState(taste.companions);
  const [children, setChildren] = useState(taste.children);
  const [gettingAround, setGettingAround] = useState(taste.gettingAround);
  const [accessNeeds, setAccessNeeds] = useState(taste.accessNeeds);
  const [dealbreakers, setDealbreakers] = useState(taste.dealbreakers);
  const [notes, setNotes] = useState(taste.notes);
  const [privateFields, setPrivateFields] = useState(taste.privateFields ?? []);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState<{ profile: UserProfile; bundle: AtlasBundle } | null>(null);
  const [copied, setCopied] = useState(false);
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [iconMode, setIconMode] = useState<IconMode>(() =>
    accountMode === "supabase" ? profile.iconMode : readStoredIconMode(),
  );

  const [uiTheme, setUiTheme] = useState<UiTheme>(() => readStoredUiTheme());

  function pickUiTheme(next: UiTheme) {
    setUiTheme(next);
    applyUiTheme(next);
  }

  useEffect(() => {
    if (!ready) return;
    void listConnectedAppsAction().then((result) => {
      if (result.ok) setApps(result.data);
    });
  }, [ready]);

  async function pickIconMode(next: IconMode) {
    setIconMode(next);
    applyIconMode(next);
    onIconMode?.(next);
    if (accountMode !== "supabase") return;
    const result = await saveIconModeAction(next);
    if (!result.ok) setError(result.error);
  }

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
        children,
        gettingAround,
        accessNeeds,
        interests,
        mustHaves,
        dealbreakers,
        notes,
        privateFields,
      },
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onSaved(result.data);
    if (editing) {
      onClose();
      return;
    }
    setReady(result.data);
  }

  if (ready && !editing) {
    const prompt = buildViaMxPrompt({ profile: ready.profile, map: ready.bundle.snapshot.map });
    const connected = apps.map((app) => guessPlatform(app.clientName)).find((platform) => platform !== null) ?? null;
    return (
      <Modal title={connected ? "Paste this into a new chat" : "Ready"} onClose={onClose}>
        <div className="space-y-4 text-sm">
          <p>Your local map for {ready.profile.homeCity} is saved.</p>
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
            Open my Local Map
          </Button>
        </div>
      </Modal>
    );
  }

  const cityField = (
    <Field label="Home city">
      <input className={controlClass} value={city} placeholder="Edinburgh" onChange={(event) => setCity(event.target.value)} />
    </Field>
  );
  const foodFields = (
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
  );
  const tripFields = (
    <div className="space-y-4">
      <ChoiceChips
        label="Trip style"
        options={INTERESTS}
        selected={interests}
        onToggle={(option) => setInterests((current) => toggleChip(current, option))}
      />
      <Field label="Must-haves">
        <textarea
          className={`${controlClass} h-20 py-2`}
          value={mustHaves}
          placeholder="A market morning, one long lunch"
          onChange={(event) => setMustHaves(event.target.value)}
        />
      </Field>
    </div>
  );
  const paceFields = (
    <div className="space-y-4">
      <ChoiceChips label="Budget" options={BUDGETS} selected={budget ? [budget] : []} onToggle={setBudget} />
      <ChoiceChips label="Travel pace" options={PACES} selected={pace ? [pace] : []} onToggle={setPace} />
      <ChoiceChips
        label="Usual company"
        options={COMPANIONS}
        selected={companions}
        onToggle={(option) => setCompanions((current) => toggleChip(current, option))}
      />
      <ChoiceChips
        label="Children"
        options={CHILDREN}
        selected={children}
        onToggle={(option) => setChildren((current) => toggleChip(current, option, "No children"))}
      />
      <ChoiceChips
        label="Getting around"
        options={GETTING_AROUND}
        selected={gettingAround}
        onToggle={(option) => setGettingAround((current) => toggleChip(current, option))}
      />
      <ChoiceChips
        label="Access needs (only your AI sees these)"
        options={ACCESS_NEEDS}
        selected={accessNeeds}
        onToggle={(option) => setAccessNeeds((current) => toggleChip(current, option))}
      />
      <Field label="Dealbreakers">
        <textarea
          className={`${controlClass} h-20 py-2`}
          value={dealbreakers}
          placeholder="No tourist traps"
          onChange={(event) => setDealbreakers(event.target.value)}
        />
      </Field>
      <Field label="Notes">
        <textarea
          className={`${controlClass} h-20 py-2`}
          value={notes}
          placeholder="Love a lively room"
          onChange={(event) => setNotes(event.target.value)}
        />
      </Field>
      <ChoiceChips
        label="Hide from trip members"
        options={PRIVACY.map((item) => item.label)}
        selected={PRIVACY.filter((item) => privateFields.includes(item.id)).map((item) => item.label)}
        onToggle={(label) => {
          const id = PRIVACY.find((item) => item.label === label)?.id;
          if (!id) return;
          setPrivateFields((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
        }}
      />
      <p className="text-xs text-muted">Dietary needs are always shared so a group trip can plan meals. Hidden fields stay off the group plan.</p>
    </div>
  );

  return (
    <Modal title={editing ? "Profile" : "Taste profile"} onClose={onClose}>
      <div className="space-y-4" data-profile-form={editing ? "edit" : "onboarding"}>
        {editing ? null : <p className="text-sm text-muted">Step {step} of {STEPS}</p>}
        {editing || step === 1 ? cityField : null}
        {editing || step === 2 ? foodFields : null}
        {editing || step === 3 ? tripFields : null}
        {editing || step === 4 ? paceFields : null}
        {editing ? (
          <section className="space-y-2 border-t border-line pt-4" data-appearance>
            <p className="text-xs font-semibold uppercase tracking-wide text-lilac">Appearance</p>
            <ThemePicker theme={uiTheme} onChange={pickUiTheme} />
            <IconStylePicker mode={iconMode} onChange={(next) => void pickIconMode(next)} />
          </section>
        ) : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          {!editing && step > 1 ? (
            <Button variant="line" onClick={() => setStep((value) => value - 1)}>
              Back
            </Button>
          ) : null}
          {!editing && step < STEPS ? (
            <Button onClick={() => setStep((value) => value + 1)} disabled={step === 1 && city.trim().length === 0}>
              Next
            </Button>
          ) : (
            <Button onClick={() => void finish()} disabled={pending || city.trim().length === 0}>
              {pending ? "Saving" : editing ? "Save profile" : "Save taste profile"}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {editing ? "Close" : "Skip for now"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ThemePicker({ theme, onChange }: { theme: UiTheme; onChange: (theme: UiTheme) => void }) {
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Theme</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Theme">
        {UI_THEME_CHOICES.map((option) => {
          const swatch = option === "auto" ? [PALETTES["lcd-sage"], PALETTES["lcd-backlit"]] : [PALETTES[option]];
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={theme === option}
              data-ui-theme-option={option}
              className={`border-2 px-3 py-3 text-left ${theme === option ? "border-accent bg-paper-2 shadow-[var(--shadow)]" : "border-line bg-card"}`}
              onClick={() => onChange(option)}
            >
              <span className="block text-sm font-medium">{UI_THEME_LABELS[option]}</span>
              <span className="mt-2 flex h-6 border border-line" aria-hidden="true">
                {swatch.map((colors) => (
                  <span key={colors.bg} className="flex flex-1">
                    <span className="flex-1" style={{ backgroundColor: colors.bg }} />
                    <span className="flex-1" style={{ backgroundColor: colors.surface }} />
                    <span className="flex-1" style={{ backgroundColor: colors.text }} />
                    <span className="flex-1" style={{ backgroundColor: colors.accent }} />
                  </span>
                ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function IconStylePicker({ mode, onChange }: { mode: IconMode; onChange: (mode: IconMode) => void }) {
  const samples = ["tacos", "cocktail-bar", "vegan", "coffee"] as const;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Icon style</p>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Icon style">
        {(["coloured", "mono"] as const).map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={mode === option}
            data-icon-style={option}
            className={`rounded-2xl border px-3 py-3 text-left ${mode === option ? "border-sea bg-white ring-2 ring-sea" : "border-line bg-card"}`}
            onClick={() => onChange(option)}
          >
            <span className="block text-sm font-medium">{option === "coloured" ? "Coloured" : "Monochrome"}</span>
            <span
              className="mt-2 flex justify-center gap-1.5"
              data-icon-mode={option}
              style={option === "mono" ? { color: "var(--ink)" } : undefined}
            >
              {samples.map((name) => (
                <IconTile key={name} name={name} size={22} />
              ))}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
