"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";

import { ConnectPanel } from "@/components/atlas/dialogs";
import { IconTile, ViaIcon } from "@/components/icons/icon";
import { resolveIconKey } from "@/lib/icons/catalog";
import { AS_USUAL, COMING_THIS_TIME, toggleCompany, withCompany } from "@via-mx/shared/ai/via-mx-ask";
import { ChoiceChips } from "@/components/atlas/choice-chips";
import { Button, Modal, controlClass } from "@/components/ui";
import { openAsk } from "@/components/atlas/open-ask";
import { customAsk, PREFERRED_AIS, playbookPrompt, type AiEventJson, type PreferredAi } from "@/lib/ai/launch";
import { PLAYBOOKS, type PlaybookScope } from "@/lib/ai/playbooks";
import { PLATFORM_LABEL, guessPlatform } from "@/lib/ai/platforms";
import type { ClientMap, UserProfile } from "@/lib/domain/types";
import { PIN_ICONS } from "@/lib/places/taxonomy";

const PROVIDERS = PREFERRED_AIS;

type AskTab = "ask" | "history";

export function AskAi({
  map,
  preferredAi,
  refreshKey,
  onPreferredAi,
  open: controlledOpen,
  onOpenChange,
  demoKey,
  mode,
  profile,
}: {
  map: ClientMap;
  preferredAi: PreferredAi | null;
  refreshKey: number;
  onPreferredAi: (provider: PreferredAi) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  demoKey: string | null;
  mode: "demo" | "supabase";
  profile: UserProfile;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const [tab, setTab] = useState<AskTab>("ask");
  const [picked, setPicked] = useState<PreferredAi | null>(null);
  const [events, setEvents] = useState<AiEventJson[]>([]);
  const [savedThread, setSavedThread] = useState<string | null>(null);
  const [draftThread, setDraftThread] = useState("");
  const [custom, setCustom] = useState("");
  const [coming, setComing] = useState<string[]>([AS_USUAL]);
  const [pending, setPending] = useState<{ prompt: string; summary: string } | null>(null);
  const [cuisineOpen, setCuisineOpen] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [trackedOpen, setTrackedOpen] = useState(open);
  if (open !== trackedOpen) {
    setTrackedOpen(open);
    if (!open) setPresetsOpen(false);
  }
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [linked, setLinked] = useState<boolean | null>(null);
  const [phase, setPhase] = useState<"connect" | "ask" | "manage">(preferredAi ? "ask" : "connect");
  const decided = useRef(false);
  const provider = picked ?? preferredAi ?? "chatgpt";
  const wanted: PlaybookScope = map.kind === "trip" ? "trip" : "city";
  const playbooks = [
    ...PLAYBOOKS.filter((playbook) => playbook.scope === wanted || playbook.scope === "all"),
    ...PLAYBOOKS.filter((playbook) => playbook.scope !== wanted && playbook.scope !== "all"),
  ];
  const cuisines = PIN_ICONS.filter((icon) => icon.group === "Cuisine");

  useEffect(() => {
    let cancel = false;
    async function load() {
      const response = await fetch(`/api/maps/${map.id}/ai-events`);
      if (!response.ok || cancel) return;
      const body = (await response.json()) as { events?: AiEventJson[]; ai_thread_url?: string | null };
      if (cancel) return;
      setEvents(body.events ?? []);
      const thread = body.ai_thread_url ?? null;
      setSavedThread(thread);
      setDraftThread(thread ?? "");
    }
    void load();
    return () => {
      cancel = true;
    };
  }, [map.id, refreshKey, open]);

  useEffect(() => {
    if (!open) {
      decided.current = false;
      return;
    }
    if (decided.current) return;
    decided.current = true;
    setPhase(preferredAi ? "ask" : "connect");
    let cancel = false;
    void fetch("/api/oauth/connections")
      .then(async (response) => {
        if (cancel || !response.ok) return;
        const body = (await response.json()) as { connections?: unknown[] };
        if (cancel) return;
        if ((body.connections ?? []).length > 0) setPhase("ask");
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [open, preferredAi]);

  useEffect(() => {
    if (!open) return;
    let cancel = false;
    void fetch("/api/oauth/connections")
      .then(async (response) => {
        if (!response.ok || cancel) return;
        const body = (await response.json()) as { connections?: { clientName: string }[] };
        if (cancel) return;
        const names = body.connections ?? [];
        setLinked(names.some((item) => guessPlatform(item.clientName) === provider));
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [open, provider]);

  function choose(next: PreferredAi) {
    setPicked(next);
    onPreferredAi(next);
    void fetch("/api/profile", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ preferred_ai: next }),
    });
  }

  function launch(prompt: string, summary: string, target: "new" | "saved") {
    openAsk({
      mapId: map.id,
      provider,
      prompt: withCompany(prompt, coming),
      summary,
      savedThread: target === "saved" ? savedThread : null,
    });
    setCopied(summary);
    void fetch(`/api/maps/${map.id}/ai-events`)
      .then(async (response) => {
        if (!response.ok) return;
        const body = (await response.json()) as { events?: AiEventJson[] };
        setEvents(body.events ?? []);
      })
      .catch(() => undefined);
  }

  function startPlaybook(prompt: string, summary: string) {
    if (savedThread) setPending({ prompt, summary });
    else launch(prompt, summary, "new");
  }

  async function saveThread(event: FormEvent) {
    event.preventDefault();
    const response = await fetch(`/api/maps/${map.id}/ai-thread`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ai_thread_url: draftThread }),
    });
    const body = (await response.json().catch(() => null)) as { ai_thread_url?: string | null; error?: string } | null;
    if (!response.ok) {
      setError(body?.error ?? "Could not save that chat link.");
      return;
    }
    setError(null);
    setSavedThread(body?.ai_thread_url ?? null);
    setDraftThread(body?.ai_thread_url ?? "");
  }

  const sheetTitle = phase === "connect" ? "Connect your AI" : phase === "manage" ? "Connection" : "AI";

  return (
    <>
      {open ? (
        <Modal title={sheetTitle} onClose={() => setOpen(false)}>
          {phase === "ask" ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              {PROVIDERS.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`nav-tab text-sm ${id === provider ? "" : ""}`}
                  data-active={id === provider ? "true" : undefined}
                  onClick={() => choose(id)}
                >
                  {PLATFORM_LABEL[id]}
                </button>
              ))}
              {linked === false ? (
                <button type="button" className="text-sm font-medium text-rose underline underline-offset-4" onClick={() => setPhase("manage")}>
                  Connect
                </button>
              ) : null}
            </div>
            <div className="flex gap-2" role="tablist" aria-label="Ask AI">
              {(
                [
                  ["ask", "Ask"],
                  ["history", "History"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  className="nav-tab text-sm"
                  data-active={tab === id ? "true" : undefined}
                  data-tab={id}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>
            {error ? <p className="text-danger">{error}</p> : null}
            {tab === "ask" ? (
              <div className="space-y-4">
                <ChoiceChips
                  label="Who's coming this time?"
                  options={COMING_THIS_TIME}
                  selected={coming}
                  onToggle={(option) => setComing((current) => toggleCompany(current, option))}
                />
                <form
                  className="space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!custom.trim()) return;
                    const prompt = customAsk(map, custom);
                    const summary = custom.trim().slice(0, 80);
                    if (savedThread) {
                      setPending({ prompt, summary });
                      return;
                    }
                    launch(prompt, summary, "new");
                    setCustom("");
                  }}
                >
                  <input
                    className={controlClass}
                    value={custom}
                    placeholder={`Ask ${PLATFORM_LABEL[provider]} about ${map.destination || map.title}`}
                    onChange={(event) => setCustom(event.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    {savedThread ? (
                      <>
                        <Button type="button" disabled={custom.trim().length === 0} onClick={() => launch(customAsk(map, custom), custom.trim().slice(0, 80), "new")}>
                          New prefilled chat
                        </Button>
                        <Button type="button" variant="line" disabled={custom.trim().length === 0} onClick={() => launch(customAsk(map, custom), custom.trim().slice(0, 80), "saved")}>
                          Copy & open saved chat
                        </Button>
                      </>
                    ) : (
                      <Button type="submit" disabled={custom.trim().length === 0}>
                        Launch
                      </Button>
                    )}
                  </div>
                </form>
                <div className="rounded-2xl border border-line">
                  <button
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-2.5 text-left"
                    data-presets-toggle
                    aria-expanded={presetsOpen}
                    onClick={() => setPresetsOpen((value) => !value)}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-2">
                        <span className="font-medium">Expert presets</span>
                        <span className="text-xs text-muted">{playbooks.length}</span>
                      </span>
                      <span className="block text-xs leading-5 text-muted">Michelin, bars, local gems, museums, kids…</span>
                    </span>
                    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" className={`shrink-0 text-muted transition ${presetsOpen ? "rotate-180" : ""}`}>
                      <path d="M5 7.5 L10 12.5 L15 7.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </button>
                  {presetsOpen ? (
                    <div className="space-y-2 border-t border-line px-2 py-2" data-presets-panel>
                      {playbooks.map((playbook) => {
                        const prompt = playbookPrompt({ slug: playbook.slug, mapName: map.title });
                        return (
                          <button
                            key={playbook.slug}
                            type="button"
                            data-playbook={playbook.slug}
                            className="flex w-full items-start gap-3 rounded-2xl bg-paper px-3 py-2 text-left hover:bg-paper-2"
                            onClick={() => {
                              if (playbook.supportsCuisine) {
                                setCuisineOpen((value) => !value);
                                return;
                              }
                              startPlaybook(prompt, playbook.shortLabel);
                            }}
                          >
                            <IconTile name={resolveIconKey(playbook.icon)} size={22} />
                            <span>
                              <span className="block font-medium">{playbook.shortLabel}</span>
                              <span className="block text-xs leading-5 text-muted">{playbook.description}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
                {presetsOpen && cuisineOpen ? (
                  <div className="flex flex-wrap gap-1.5" data-cuisine-picker>
                    {cuisines.map((cuisine) => (
                      <button
                        key={cuisine.id}
                        type="button"
                        data-cuisine={cuisine.id}
                        className="text-sm underline underline-offset-4 decoration-line"
                        onClick={() =>
                          startPlaybook(
                            playbookPrompt({
                              slug: "cuisine-hunt",
                              mapName: map.title,
                              cuisine: cuisine.id,
                              cuisineLabel: cuisine.label,
                            }),
                            `${cuisine.label} cuisine`,
                          )
                        }
                      >
                        <ViaIcon name={resolveIconKey(cuisine.id)} size={16} />
                        {cuisine.label}
                      </button>
                    ))}
                  </div>
                ) : null}
                {pending && savedThread ? (
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" onClick={() => launch(pending.prompt, pending.summary, "new")}>
                      New prefilled chat
                    </Button>
                    <Button type="button" variant="line" onClick={() => launch(pending.prompt, pending.summary, "saved")}>
                      Copy & open saved chat
                    </Button>
                  </div>
                ) : null}
                {savedThread ? (
                  <p className="text-xs leading-5 text-muted">
                    A chip opens the saved chat and copies the prompt. Launch does the same. New prefilled chat starts fresh in {PLATFORM_LABEL[provider]}.
                  </p>
                ) : (
                  <p className="text-xs leading-5 text-muted">
                    Launch copies the prompt and opens a new {PLATFORM_LABEL[provider]} chat with it filled in. Via-MX does not call an AI itself.
                  </p>
                )}
                <form className="space-y-2" onSubmit={saveThread}>
                  <p className="font-medium">Saved chat for this map</p>
                  <input
                    className={controlClass}
                    value={draftThread}
                    placeholder="https://"
                    inputMode="url"
                    onChange={(event) => setDraftThread(event.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" variant="line">
                      {draftThread.trim() ? "Save chat link" : "Clear saved chat"}
                    </Button>
                    {savedThread ? (
                      <a
                        href={savedThread}
                        target="_blank"
                        rel="noreferrer"
                        className="link-btn text-rose"
                      >
                        Open saved chat
                      </a>
                    ) : null}
                  </div>
                </form>
              </div>
            ) : (
              <ul className="space-y-3">
                {events.length === 0 ? (
                  <li className="text-muted">Launches and edits from Claude, ChatGPT, or Grok show up here.</li>
                ) : (
                  events.map((item) => (
                    <li key={item.id} className="rounded-2xl bg-paper px-3 py-3">
                      <p>
                        {item.kind === "prompt_launched"
                          ? `${providerLabel(item.provider)} · ${item.summary} · ${ago(item.created_at)}`
                          : `${providerLabel(item.provider)} ${lowerFirst(item.summary)} · ${ago(item.created_at)}`}
                      </p>
                      {item.kind === "prompt_launched" && item.prompt_text ? (
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            className="link-btn text-rose text-sm"
                            onClick={() => launch(item.prompt_text ?? "", item.summary, savedThread ? "saved" : "new")}
                          >
                            Re-ask
                          </button>
                          <button
                            type="button"
                            className="link-btn text-rose text-sm"
                            onClick={async () => {
                              await navigator.clipboard.writeText(item.prompt_text ?? "");
                              setCopied(item.id);
                            }}
                          >
                            {copied === item.id ? "Copied" : "Copy"}
                          </button>
                        </div>
                      ) : null}
                    </li>
                  ))
                )}
              </ul>
            )}
            <button type="button" className="text-sm font-medium text-muted underline underline-offset-4" onClick={() => setPhase("manage")}>
              Manage connection
            </button>
          </div>
          ) : (
            <div className="space-y-3">
              {phase === "manage" ? (
                <button type="button" className="text-sm font-medium underline underline-offset-4" onClick={() => setPhase("ask")}>
                  Back
                </button>
              ) : null}
              <ConnectPanel
                demoKey={demoKey}
                mode={mode}
                profile={profile}
                map={map}
                initialPlatform={preferredAi ?? "chatgpt"}
                onPreferredAi={onPreferredAi}
              />
            </div>
          )}
        </Modal>
      ) : null}
    </>
  );
}

function providerLabel(provider: string): string {
  if (provider === "claude" || provider === "chatgpt" || provider === "grok" || provider === "gemini") {
    return PLATFORM_LABEL[provider];
  }
  if (!provider || provider === "ai") return "AI";
  return provider;
}

function lowerFirst(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function ago(iso: string): string {
  const minutes = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

