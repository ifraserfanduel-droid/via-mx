"use client";

import { useEffect, useRef, useState } from "react";

import { PasteMessageCard } from "@/components/atlas/paste-card";
import { Button, Field, Modal, controlClass } from "@/components/ui";
import { createKeyAction, listKeysAction, revokeKeyAction } from "@/lib/actions/atlas";
import { clearConnectedHintAction, disconnectAppAction, type ConnectedApp } from "@/lib/actions/oauth-apps";
import { MCP_URL, buildViaMxPrompt } from "@/lib/ai/prompt-builder";
import { CHATGPT_PLUGINS_URL, hrefForAiOpen, type ClientOs } from "@/lib/ai/open-external";
import {
  PLATFORM_CONNECT_MOBILE_SUPPORTED,
  PLATFORM_CONNECT_URL,
  PLATFORM_LABEL,
  PLATFORM_ORDER,
  guessPlatform,
  platformMatches,
  type AiPlatformId,
} from "@/lib/ai/platforms";
import { useClientOs } from "@/lib/ai/use-client-os";
import type { ApiKeyPublic, ClientMap, UserProfile } from "@/lib/domain/types";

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
    "On a computer browser (not the ChatGPT phone app): open ChatGPT → Plugins.",
    "Tap + → Add custom MCP server.",
    `Name it Via-MX, paste ${MCP_URL}, choose authentication, accept the risk warning, then Create as a plugin.`,
    "Sign in with Via-MX when prompted.",
  ],
  grok: [
    `Open Grok and paste ${MCP_URL} (or add it under Connectors).`,
    "Tap Connect and sign in with Via-MX.",
  ],
  other: ["Copy the URL and add it in any AI app that supports remote MCP servers with OAuth."],
};

function connectOpenLabel(platformId: AiPlatformId, os: ClientOs): string {
  if (platformId === "claude") return "Open Claude Connectors";
  if (platformId === "chatgpt") {
    if (os === "desktop") return "Open ChatGPT Plugins";
    return "Open ChatGPT on the web";
  }
  return `Open ${PLATFORM_LABEL[platformId]}`;
}

export function ConnectDialog({
  onClose,
  ...panel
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
  return (
    <Modal title="Connect your AI" onClose={onClose}>
      <ConnectPanel {...panel} />
    </Modal>
  );
}

export function ConnectPanel({
  demoKey,
  mode,
  profile,
  map,
  initialStep = 1,
  initialPlatform = "chatgpt",
  onPreferredAi,
}: {
  demoKey: string | null;
  mode: "demo" | "supabase";
  profile: UserProfile;
  map: ClientMap | null;
  initialStep?: 1 | 2;
  initialPlatform?: AiPlatformId;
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
  const clientOs = useClientOs();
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
            {platformId === "chatgpt" && !PLATFORM_CONNECT_MOBILE_SUPPORTED.chatgpt && clientOs !== "desktop" ? (
              <p className="rounded-2xl bg-[#f8efe4] px-3 py-3 leading-6 text-ink">
                ChatGPT only lets you add a custom MCP connector on the <strong>web</strong> (desktop or laptop browser). The phone app cannot add connectors — copy the URL below, then finish setup on a computer.
              </p>
            ) : null}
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
              {copied === "url" ? "Copied" : "Copy Via-MX MCP URL"}
            </Button>
            {PLATFORM_CONNECT_URL[platformId] ? (
              <a
                href={
                  platformId === "chatgpt"
                    ? hrefForAiOpen(CHATGPT_PLUGINS_URL, { provider: "chatgpt", os: clientOs })
                    : PLATFORM_CONNECT_URL[platformId]!
                }
                target={clientOs === "desktop" ? "_blank" : undefined}
                rel="noreferrer"
                className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line bg-card px-4 text-sm font-medium"
              >
                {connectOpenLabel(platformId, clientOs)}
              </a>
            ) : null}
            {platformId === "chatgpt" && clientOs !== "desktop" ? (
              <p className="text-xs leading-5 text-muted">
                That button may open the ChatGPT app or the website. Either way, add the connector from a computer at Plugins → + → Add custom MCP server.
              </p>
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
  );
}
