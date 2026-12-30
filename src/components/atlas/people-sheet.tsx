"use client";

import { useState } from "react";

import { Button, Modal, controlClass } from "@/components/ui";
import { shareMapAction, type ActionResult } from "@/lib/actions/atlas";
import type { CollabInvite, CollabMember, InviteRole, MemberRole, ShareWindow } from "@/lib/collab/model";
import type { AtlasBundle, ClientMap, ShareScope } from "@/lib/domain/types";

const WINDOWS: { id: ShareWindow; label: string }[] = [
  { id: "1h", label: "1 hr" },
  { id: "4h", label: "4 hrs" },
  { id: "open", label: "While open" },
  { id: "off", label: "Off" },
];

export function PeopleButton({
  members,
  onClick,
  className = "",
  floating = false,
}: {
  members: CollabMember[];
  onClick: () => void;
  className?: string;
  floating?: boolean;
}) {
  const shared = members.length > 1;
  const face = shared ? (
    <span className="flex items-center">
      <span className="flex -space-x-2">
        {members.slice(0, 3).map((member) => (
          <span
            key={member.userId}
            className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold text-white ring-2 ring-white"
            style={{ background: member.avatarColor }}
          >
            {member.initials}
          </span>
        ))}
      </span>
    </span>
  ) : (
    <PeopleIcon />
  );
  if (floating) {
    return (
      <button
        type="button"
        className={`map-float h-10 shrink-0 rounded-full p-0 ${shared ? "px-1.5" : "w-10"} ${className}`}
        onClick={onClick}
        data-people-button
        aria-label="People"
      >
        {face}
      </button>
    );
  }
  return (
    <Button variant="ghost" className={`text-sm ${className}`} onClick={onClick} data-people-button>
      {shared ? (
        <span className="flex items-center">
          <span className="flex -space-x-2">
            {members.slice(0, 3).map((member) => (
              <span
                key={member.userId}
                className="grid h-6 w-6 place-items-center rounded-full text-[10px] font-semibold text-white ring-2 ring-card"
                style={{ background: member.avatarColor }}
              >
                {member.initials}
              </span>
            ))}
          </span>
        </span>
      ) : (
        "People"
      )}
    </Button>
  );
}

function PeopleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8" r="2.4" stroke="currentColor" strokeWidth="1.8" />
      <path d="M4.6 17.4c.6-2.3 2.3-3.5 4.4-3.5s3.8 1.2 4.4 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16.4" cy="9" r="1.8" stroke="currentColor" strokeWidth="1.8" />
      <path d="M15.4 13.9c1.5.3 2.6 1.2 3.2 2.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function LiveLocationPill({
  mode,
  busy,
  tucked,
  onPing,
  onOpen,
}: {
  mode: ShareWindow;
  busy: boolean;
  tucked: boolean;
  onPing: () => void;
  onOpen: () => void;
}) {
  const label = mode === "off" ? "Share location" : mode === "open" ? "Live · while open" : mode === "1h" ? "Live · 1 hr" : "Live · 4 hrs";
  return (
    <div
      className={`pointer-events-auto absolute left-3 z-40 lg:bottom-5 ${tucked ? "max-lg:hidden" : "bottom-[calc(7.5rem+0.75rem)]"}`}
      data-location-mode={mode}
    >
      <div className="flex items-center gap-1 rounded-full bg-card/95 p-1 shadow-md">
        <button type="button" className="h-9 rounded-full px-3 text-sm font-medium" onClick={onOpen}>
          {label}
        </button>
        <button type="button" className="h-9 rounded-full bg-accent px-3 text-sm font-medium text-accent-ink disabled:opacity-50" disabled={busy} onClick={onPing}>
          Ping
        </button>
      </div>
    </div>
  );
}

export function PeopleSheet({
  map,
  members,
  invites,
  role,
  mode,
  note,
  status,
  busy,
  pending,
  onClose,
  onNote,
  onMode,
  onPing,
  onCreate,
  onReset,
  onRemove,
  onCommit,
}: {
  map: ClientMap;
  members: CollabMember[];
  invites: CollabInvite[];
  role: MemberRole;
  mode: ShareWindow;
  note: string;
  status: string | null;
  busy: boolean;
  pending: boolean;
  onClose: () => void;
  onNote: (note: string) => void;
  onMode: (mode: ShareWindow) => void;
  onPing: () => void;
  onCreate: (role: InviteRole) => void;
  onReset: (invite: CollabInvite) => void;
  onRemove: (userId: string) => void;
  onCommit: (result: Promise<ActionResult<AtlasBundle>>) => void;
}) {
  const [inviteRole, setInviteRole] = useState<InviteRole>("editor");
  const [copied, setCopied] = useState<"invite" | "public" | null>(null);
  const { isPublic, shareScope: scope } = map;
  const saveSharing = (nextPublic: boolean, nextScope: ShareScope) => {
    setCopied(null);
    onCommit(shareMapAction(map.id, nextPublic, nextScope));
  };
  const invite = invites.find((item) => item.role === inviteRole) ?? null;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const inviteUrl = invite ? `${origin}${invite.path}` : "";
  const publicUrl = `${origin}/m/${map.slug}`;

  return (
    <Modal title="People" onClose={onClose}>
      <div className="space-y-6">
        {role === "owner" ? (
          <section className="space-y-3">
            <div>
              <h3 className="font-medium">Private invite link</h3>
              <p className="text-sm text-muted">Anyone with the link can join this trip. Viewers can follow the plan and Today. They cannot edit it.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className={`h-9 rounded-full px-3 text-sm ${inviteRole === "editor" ? "bg-accent text-accent-ink" : "bg-paper"}`}
                onClick={() => setInviteRole("editor")}
              >
                Can edit
              </button>
              <button
                type="button"
                className={`h-9 rounded-full px-3 text-sm ${inviteRole === "viewer" ? "bg-accent text-accent-ink" : "bg-paper"}`}
                onClick={() => setInviteRole("viewer")}
              >
                View only
              </button>
            </div>
            {invite ? (
              <p className="break-all rounded-xl bg-paper px-3 py-2 text-sm" data-invite-link>
                {inviteUrl}
              </p>
            ) : (
              <p className="text-sm text-muted">No {inviteRole === "editor" ? "edit" : "view-only"} link yet.</p>
            )}
            <div className="flex flex-wrap gap-2">
              {invite ? (
                <Button
                  variant="line"
                  disabled={busy}
                  onClick={async () => {
                    await navigator.clipboard.writeText(inviteUrl);
                    setCopied("invite");
                  }}
                >
                  {copied === "invite" ? "Copied" : "Copy invite link"}
                </Button>
              ) : (
                <Button disabled={busy} onClick={() => onCreate(inviteRole)}>
                  Create invite link
                </Button>
              )}
              {invite ? (
                <Button variant="line" disabled={busy} onClick={() => onReset(invite)}>
                  Reset link
                </Button>
              ) : null}
            </div>
          </section>
        ) : null}

        <section className="space-y-2">
          <h3 className="font-medium">People on this trip</h3>
          <ul className="divide-y divide-line">
            {members.map((member) => (
              <li key={member.userId} className="flex items-center gap-3 py-2" data-member={member.displayName}>
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
                  style={{ background: member.avatarColor }}
                >
                  {member.initials}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {member.displayName}
                    {member.isYou ? " · You" : ""}
                  </span>
                  <span className="block text-xs text-muted">{member.role === "owner" ? "Host" : member.role === "editor" ? "Can edit" : "View only"}</span>
                </span>
                {role === "owner" && member.role !== "owner" ? (
                  <button type="button" className="text-sm text-danger" disabled={busy} onClick={() => onRemove(member.userId)}>
                    Remove
                  </button>
                ) : null}
                {member.isYou && member.role !== "owner" ? (
                  <button type="button" className="text-sm text-danger" disabled={busy} onClick={() => onRemove(member.userId)}>
                    Leave
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-3">
          <div>
            <h3 className="font-medium">Share my location</h3>
            <p className="text-sm text-muted">Updates live while Via-MX is open — tap Ping anytime to refresh.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {WINDOWS.map((item) => (
              <button
                key={item.id}
                type="button"
                data-location-choice={item.id}
                className={`h-9 rounded-full px-3 text-sm ${mode === item.id ? "bg-accent text-accent-ink" : "bg-paper"}`}
                onClick={() => onMode(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <input
            className={controlClass}
            value={note}
            maxLength={80}
            placeholder="Heading to dinner"
            aria-label="Status note"
            onChange={(event) => onNote(event.target.value)}
          />
          <Button variant="line" disabled={busy} onClick={onPing}>
            Ping my location
          </Button>
        </section>

        {role === "owner" ? (
          <section className="space-y-3 border-t border-line pt-4">
            <h3 className="font-medium">Public read-only link</h3>
            <label className="flex items-center justify-between gap-3 text-sm">
              <span>Public page</span>
              <input type="checkbox" data-public-page checked={isPublic} disabled={pending} onChange={(event) => saveSharing(event.target.checked, scope)} />
            </label>
            <fieldset className="space-y-2 text-sm">
              <legend className="mb-1 font-medium">Who can see places</legend>
              <label className="flex gap-2">
                <input type="radio" name="public-scope" checked={scope === "all"} disabled={pending} onChange={() => saveSharing(isPublic, "all")} />
                All places on this map
              </label>
              <label className="flex gap-2">
                <input type="radio" name="public-scope" checked={scope === "visited"} disabled={pending} onChange={() => saveSharing(isPublic, "visited")} />
                Only places marked visited
              </label>
            </fieldset>
            {isPublic ? (
              <>
                <p data-public-link className="break-all rounded-xl bg-paper px-3 py-2 text-sm">{publicUrl}</p>
                <Button
                  variant="line"
                  onClick={async () => {
                    await navigator.clipboard.writeText(publicUrl);
                    setCopied("public");
                  }}
                >
                  {copied === "public" ? "Copied" : "Copy link"}
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted">Turn this on to get a link anyone can open.</p>
            )}
          </section>
        ) : null}
        {status ? <p className="text-sm text-danger">{status}</p> : null}
      </div>
    </Modal>
  );
}
