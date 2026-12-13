"use client";

import { useEffect, useRef, useState } from "react";

import { PasteMessageCard } from "@/components/atlas/paste-card";
import { Button, Field, Modal, controlClass } from "@/components/ui";
import { createKeyAction, listKeysAction, revokeKeyAction } from "@/lib/actions/atlas";
import { shareMapAction, type ActionResult } from "@/lib/actions/atlas";
import { clearConnectedHintAction, disconnectAppAction, type ConnectedApp } from "@/lib/actions/oauth-apps";
import { MCP_URL, buildViaMxPrompt } from "@/lib/ai/prompt-builder";
import {
  PLATFORM_CONNECT_URL,
  PLATFORM_LABEL,
  PLATFORM_ORDER,
  guessPlatform,
  platformMatches,
  type AiPlatformId,
} from "@/lib/ai/platforms";
import type { ApiKeyPublic, AtlasBundle, ClientMap, ShareScope, UserProfile } from "@/lib/domain/types";

function rememberPreferred(
  id: AiPlatformId,
  onPreferredAi?: (provider: "claude" | "chatgpt" | "grok") => void,
) {
  if (id === "other") return;
  onPreferredAi?.(id);
  void fetch("/api/profile", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ preferred_ai: id }),
  });
}

const CONNECT_STEPS: Record<AiPlatformId, string[]> = {
  claude: [
    "Open Claude → Settings → Connectors → Add custom connector.",
    `Paste ${MCP_URL} and tap Connect.`,
    "Sign in with Via-MX.",
  ],
  chatgpt: [
    "Open ChatGPT → Settings → Apps & Connectors → Create / Add connector.",
    `Paste ${MCP_URL} and sign in with Via-MX.`,
  ],
  grok: [
    `Open Grok and paste ${MCP_URL} (or add it under Connectors).`,
    "Tap Connect and sign in with Via-MX.",
  ],
  other: ["Copy the URL and add it in any AI app that supports remote MCP servers with OAuth."],
};

export function ShareDialog({
  map,
  pending,
  onClose,
  onCommit,
}: {
  map: ClientMap;
  pending: boolean;
  onClose: () => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
}) {
  const [isPublic, setIsPublic] = useState(map.isPublic);
  const [scope, setScope] = useState<ShareScope>(map.shareScope);
  const [copied, setCopied] = useState(false);
  const url = typeof window === "undefined" ? `/m/${map.slug}` : `${window.location.origin}/m/${map.slug}`;

  return (
    <Modal title="Share map" onClose={onClose}>
      <div className="space-y-4">
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>Public link</span>
          <input type="checkbox" checked={isPublic} onChange={(event) => setIsPublic(event.target.checked)} />
        </label>
        <fieldset className="space-y-2 text-sm">
          <legend className="mb-1 font-medium">Who can see places</legend>
          <label className="flex gap-2">
            <input type="radio" name="scope" checked={scope === "all"} onChange={() => setScope("all")} />
            All places on this map
          </label>
          <label className="flex gap-2">
            <input type="radio" name="scope" checked={scope === "visited"} onChange={() => setScope("visited")} />
            Only places marked visited
          </label>
        </fieldset>
        <p className="text-sm text-muted">
          Research notes and your place notes are visible on the public map for whichever places you include.
        </p>
        <p className="break-all rounded-xl bg-paper px-3 py-2 text-sm">{url}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            disabled={pending}
            onClick={() => {
              onCommit(shareMapAction(map.id, isPublic, scope));
            }}
          >
            Save sharing
          </Button>
          <Button
            variant="line"
            onClick={async () => {
              await navigator.clipboard.writeText(url);
              setCopied(true);
            }}
          >
            {copied ? "Copied" : "Copy link"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function ConnectDialog({
  demoKey,
  mode,
  profile,
  map,
  initialStep = 1,
  initialPlatform = "chatgpt",
  onClose,
  onPreferredAi,
}: {
  demoKey: string | null;
  mode: "demo" | "supabase";
  profile: UserProfile;
  map: ClientMap | null;
  initialStep?: 1 | 2;
  initialPlatform?: AiPlatformId;
  onClose: () => void;
  onPreferredAi?: (provider: "claude" | "chatgpt" | "grok") => void;
}) {
  const [label, setLabel] = useState("My assistant");
  const [keys, setKeys] = useState<ApiKeyPublic[]>([]);
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [appError, setAppError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [platformId, setPlatformId] = useState<AiPlatformId>(initialPlatform);
  const [step, setStep] = useState<1 | 2>(initialStep);
  const [linked, setLinked] = useState(initialStep === 2);
  const knownIds = useRef<Set<string> | null>(null);
  const platformRef = useRef(platformId);
  const preferredRef = useRef(onPreferredAi);

  useEffect(() => {
    platformRef.current = platformId;
  }, [platformId]);

  useEffect(() => {
    preferredRef.current = onPreferredAi;
  }, [onPreferredAi]);

  useEffect(() => {
    void listKeysAction().then((result) => {
      if (result.ok) setKeys(result.data.filter((key) => !key.revokedAt));
    });
    if (initialStep === 2) void clearConnectedHintAction();
  }, [initialStep]);

  useEffect(() => {
    let cancel = false;
    async function refresh() {
      const response = await fetch("/api/oauth/connections");
      if (cancel) return;
      if (!response.ok) {
        if (response.status === 401) setAppError("Sign in to see connected apps.");
        return;
      }
      const body = (await response.json()) as {
        connections?: { id: string; clientName: string; scope: string | null; createdAt: string; lastUsedAt: string | null }[];
      };
      if (cancel) return;
      const next = body.connections ?? [];
      setAppError(null);
      setApps(next);
      const ids = next.map((app) => app.id);
      if (knownIds.current === null) {
        knownIds.current = new Set(ids);
        if (next.some((app) => platformMatches(app.clientName, platformRef.current))) {
          setLinked(true);
          setStep(2);
          rememberPreferred(platformRef.current, preferredRef.current);
        }
        return;
      }
      const freshApps = next.filter((app) => !knownIds.current?.has(app.id));
      for (const id of ids) knownIds.current.add(id);
      if (freshApps.length === 0) return;
      const guessed = guessPlatform(freshApps[0].clientName) ?? "other";
      setPlatformId(guessed);
      setLinked(true);
      setStep(2);
      rememberPreferred(guessed, preferredRef.current);
    }
    void refresh();
    const timer = window.setInterval(() => void refresh(), 4000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      cancel = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const prompt = buildViaMxPrompt({ profile, map });
  const token = fresh ?? demoKey ?? "vmx_live_paste_your_key";
  const snippet = JSON.stringify(
    {
      mcpServers: {
        "via-mx": {
          type: "http",
          url: MCP_URL,
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    },
    null,
    2,
  );

  return (
    <Modal title="Connect your AI" onClose={onClose}>
      <div className="space-y-5 text-sm">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="AI app">
          {PLATFORM_ORDER.map((id) => {
            const selected = id === platformId;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`h-11 rounded-full px-4 text-sm font-medium ${selected ? "bg-ink text-white" : "bg-paper text-ink"}`}
                onClick={() => {
                  setPlatformId(id);
                  const matched = apps.some((app) => platformMatches(app.clientName, id));
                  setLinked(matched);
                  setStep(matched ? 2 : 1);
                  rememberPreferred(id, onPreferredAi);
                }}
              >
                {PLATFORM_LABEL[id]}
              </button>
            );
          })}
        </div>
        {step === 2 && linked ? (
          <p className="rounded-full bg-[#e5f2ea] px-3 py-2 text-center font-medium text-[#1f6b3a]">
            ✓ {PLATFORM_LABEL[platformId]} connected!
          </p>
        ) : null}
        {step === 1 ? (
          <div className="space-y-3">
            <p className="font-medium">Step 1 — Connect {PLATFORM_LABEL[platformId]}</p>
            <ol className="list-decimal space-y-2 pl-5 leading-6 text-muted">
              {CONNECT_STEPS[platformId].map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
            <p className="break-all rounded-xl bg-paper px-3 py-2 font-mono text-xs leading-5">{MCP_URL}</p>
            <Button
              className="w-full"
              onClick={async () => {
                await navigator.clipboard.writeText(MCP_URL);
                setCopied("url");
              }}
            >
              {copied === "url" ? "Copied" : "Copy URL"}
            </Button>
            {PLATFORM_CONNECT_URL[platformId] ? (
              <a
                href={PLATFORM_CONNECT_URL[platformId]}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line bg-card px-4 text-sm font-medium"
              >
                Open {PLATFORM_LABEL[platformId]}
                {platformId === "claude" ? " Connectors" : ""}
              </a>
            ) : null}
            <Button variant="line" className="w-full" onClick={() => setStep(2)}>
              Already connected → Next
            </Button>
          </div>
        ) : (
          <PasteMessageCard
            platform={platformId}
            prompt={prompt}
            copied={copied === "prompt"}
            onCopy={async () => {
              await navigator.clipboard.writeText(prompt);
              setCopied("prompt");
            }}
          />
        )}
        <div className="space-y-2">
          <p className="font-medium">Connected AI apps</p>
          {mode !== "supabase" ? <p className="text-muted">Sign in with a Via-MX account to see apps that connected with OAuth.</p> : null}
          {appError ? <p className="text-danger">{appError}</p> : null}
          {mode === "supabase" && apps.length === 0 && !appError ? <p className="text-muted">No AI apps are connected yet.</p> : null}
          <ul className="space-y-2">
            {apps.map((app) => (
              <li key={app.id} className="flex items-center justify-between gap-3">
                <span>
                  <span className="block font-medium">{app.clientName}</span>
                  <span className="text-xs text-muted">{app.scope ?? "maps"}</span>
                </span>
                <Button
                  variant="danger"
                  className="h-9"
                  onClick={async () => {
                    const result = await disconnectAppAction(app.id);
                    if (result.ok) setApps((current) => current.filter((item) => item.id !== app.id));
                    else setAppError(result.error);
                  }}
                >
                  Disconnect
                </Button>
              </li>
            ))}
          </ul>
        </div>
        <details className="rounded-2xl border border-line px-3 py-2">
          <summary className="cursor-pointer font-medium">Advanced: Manual API keys</summary>
          <div className="mt-3 space-y-3">
            <p className="text-muted">For a CLI or custom client. Most people can skip this and sign in instead.</p>
            {demoKey ? (
              <p className="rounded-xl bg-paper px-3 py-2">
                Local demo key: <span className="font-mono">{demoKey}</span>
              </p>
            ) : null}
            <form
              className="flex gap-2"
              onSubmit={async (event) => {
                event.preventDefault();
                const result = await createKeyAction(label);
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                setFresh(result.data.token);
                setKeys((current) => [result.data.key, ...current]);
                setError(null);
              }}
            >
              <input className={controlClass} value={label} onChange={(event) => setLabel(event.target.value)} aria-label="Key label" />
              <Button type="submit">Create key</Button>
            </form>
            {error ? <p className="text-danger">{error}</p> : null}
            {fresh ? (
              <p className="rounded-xl bg-[#f8efe4] px-3 py-2">
                Copy this key now. Via-MX stores only a hash.
                <span className="mt-1 block break-all font-mono text-xs">{fresh}</span>
              </p>
            ) : null}
            <ul className="space-y-2">
              {keys.map((key) => (
                <li key={key.id} className="flex items-center justify-between gap-3">
                  <span>
                    <span className="block font-medium">{key.label}</span>
                    <span className="font-mono text-xs text-muted">{key.keyPrefix}…</span>
                  </span>
                  <Button
                    variant="danger"
                    className="h-9"
                    onClick={async () => {
                      const result = await revokeKeyAction(key.id);
                      if (result.ok) setKeys(result.data.filter((item) => !item.revokedAt));
                    }}
                  >
                    Revoke
                  </Button>
                </li>
              ))}
            </ul>
            <Field label="Client config">
              <textarea className={`${controlClass} h-36 py-2 font-mono text-xs`} readOnly value={snippet} />
            </Field>
            <Button
              variant="line"
              onClick={async () => {
                await navigator.clipboard.writeText(snippet);
                setCopied("config");
              }}
            >
              {copied === "config" ? "Copied" : "Copy config"}
            </Button>
          </div>
        </details>
      </div>
    </Modal>
  );
}
