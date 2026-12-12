"use client";

import { useEffect, useState } from "react";

import { Button, Field, Modal, controlClass } from "@/components/ui";
import { createKeyAction, listKeysAction, revokeKeyAction } from "@/lib/actions/atlas";
import { shareMapAction, type ActionResult } from "@/lib/actions/atlas";
import type { ApiKeyPublic, AtlasBundle, ClientMap, ShareScope } from "@/lib/domain/types";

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
  onClose,
}: {
  demoKey: string | null;
  onClose: () => void;
}) {
  const [label, setLabel] = useState("My assistant");
  const [keys, setKeys] = useState<ApiKeyPublic[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const endpoint = typeof window === "undefined" ? "/api/mcp" : `${window.location.origin}/api/mcp`;

  useEffect(() => {
    void listKeysAction().then((result) => {
      if (result.ok) setKeys(result.data.filter((key) => !key.revokedAt));
    });
  }, []);

  const token = fresh ?? demoKey ?? "fn_live_paste_your_key";
  const snippet = JSON.stringify(
    {
      mcpServers: {
        fieldnote: {
          type: "http",
          url: endpoint,
          headers: { Authorization: `Bearer ${token}` },
        },
      },
    },
    null,
    2,
  );

  return (
    <Modal title="Connect your AI" onClose={onClose}>
      <div className="space-y-4 text-sm">
        <p>Point Cursor, Claude, Grok, or any MCP client at your maps. Fieldnote does not include its own model.</p>
        <Field label="Endpoint">
          <input className={controlClass} readOnly value={endpoint} />
        </Field>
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
            Copy this key now. Fieldnote stores only a hash.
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
          <textarea className={`${controlClass} h-40 py-2 font-mono text-xs`} readOnly value={snippet} />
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
    </Modal>
  );
}
