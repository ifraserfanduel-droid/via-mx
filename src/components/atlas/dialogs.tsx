"use client";

import { useEffect, useState } from "react";

import { Button, Field, Modal, controlClass } from "@/components/ui";
import { createKeyAction, listKeysAction, revokeKeyAction } from "@/lib/actions/atlas";
import { shareMapAction, type ActionResult } from "@/lib/actions/atlas";
import { disconnectAppAction, listConnectedAppsAction, type ConnectedApp } from "@/lib/actions/oauth-apps";
import { buildViaMxPrompt, MCP_URL } from "@/lib/ai/prompt-builder";
import type { ApiKeyPublic, AtlasBundle, ClientMap, ShareScope, UserProfile } from "@/lib/domain/types";

const STARTER_PROMPTS = [
  "Plan a 4-day food and mezcal trip to Mexico City on a new Via-MX map",
  "Build a hometown guide for Edinburgh with my favorite restaurants and bars",
  "Add these notes to my Via-MX map and sort them into emoji lists",
  "I visited Hartwood and Gitano. Mark them visited with my notes",
];

const AI_PLATFORMS = [
  {
    id: "chatgpt",
    label: "ChatGPT",
    steps: [
      "In ChatGPT, go to Settings → Apps & Connectors → Add connector and paste the URL.",
      "Sign in with your Via-MX account — no API key needed.",
    ],
  },
  {
    id: "claude",
    label: "Claude",
    steps: [
      "In Claude, go to Settings → Connectors → Add custom connector and paste the URL.",
      "Sign in with your Via-MX account — no API key needed.",
    ],
  },
  {
    id: "grok",
    label: "Grok",
    steps: [
      "Add https://via-mx.vercel.app/api/mcp as a connector (or paste it in chat and ask Grok to connect it).",
      "Tap Connect and sign in with your Via-MX account.",
    ],
  },
  {
    id: "other",
    label: "Other AI",
    note: "Works with any AI app that supports remote MCP servers with OAuth.",
  },
] as const;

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
  onClose,
}: {
  demoKey: string | null;
  mode: "demo" | "supabase";
  profile: UserProfile;
  map: ClientMap | null;
  onClose: () => void;
}) {
  const [label, setLabel] = useState("My assistant");
  const [keys, setKeys] = useState<ApiKeyPublic[]>([]);
  const [apps, setApps] = useState<ConnectedApp[]>([]);
  const [appError, setAppError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [platformId, setPlatformId] = useState<(typeof AI_PLATFORMS)[number]["id"]>("chatgpt");
  const platform = AI_PLATFORMS.find((item) => item.id === platformId) ?? AI_PLATFORMS[0];

  useEffect(() => {
    void listKeysAction().then((result) => {
      if (result.ok) setKeys(result.data.filter((key) => !key.revokedAt));
    });
    if (mode !== "supabase") return;
    void listConnectedAppsAction().then((result) => {
      if (result.ok) setApps(result.data);
      else setAppError(result.error);
    });
  }, [mode]);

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
        <p>ChatGPT, Claude, and Grok can keep your maps. Pick your app, copy the link, and sign in with your Via-MX account.</p>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="AI app">
          {AI_PLATFORMS.map((item) => {
            const selected = item.id === platform.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                className={`h-11 rounded-full px-4 text-sm font-medium ${selected ? "bg-ink text-white" : "bg-paper text-ink"}`}
                onClick={() => setPlatformId(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
        <div className="space-y-3" role="tabpanel">
          <div className="space-y-2">
            <p className="font-medium">Step 1: Copy Connector URL</p>
            <p className="break-all rounded-xl bg-paper px-3 py-2 font-mono text-xs leading-5">{MCP_URL}</p>
            <Button
              className="w-full"
              onClick={async () => {
                await navigator.clipboard.writeText(MCP_URL);
                setCopied("url");
              }}
            >
              {copied === "url" ? "Copied" : "Copy Connector URL"}
            </Button>
            {"steps" in platform ? (
              <ol className="list-decimal space-y-2 pl-5 leading-6 text-muted">
                {platform.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              <p className="leading-6 text-muted">{platform.note}</p>
            )}
          </div>
          <div className="space-y-2">
            <p className="font-medium">Step 2: Copy Full AI Prompt</p>
            <Button
              variant="line"
              className="w-full"
              onClick={async () => {
                await navigator.clipboard.writeText(prompt);
                setCopied("prompt");
              }}
            >
              {copied === "prompt" ? "Copied" : "Copy Full AI Prompt"}
            </Button>
            <details className="rounded-2xl bg-paper px-3 py-2">
              <summary className="cursor-pointer font-medium">Preview the prompt</summary>
              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap text-xs leading-5">{prompt}</pre>
            </details>
          </div>
        </div>
        <div className="space-y-2">
          <p className="font-medium">Try saying…</p>
          <ul className="space-y-2">
            {STARTER_PROMPTS.map((prompt) => (
              <li key={prompt}>
                <button
                  type="button"
                  className="w-full rounded-2xl bg-paper px-3 py-2 text-left leading-6 hover:bg-paper-2"
                  onClick={async () => {
                    await navigator.clipboard.writeText(prompt);
                    setCopied(prompt);
                  }}
                >
                  {copied === prompt ? "Copied" : prompt}
                </button>
              </li>
            ))}
          </ul>
        </div>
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
