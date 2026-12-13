"use client";

import { useEffect, useRef, useState } from "react";

import type { CollabInvite, CollabMember, InviteRole, MemberRole, PersonPin, ShareWindow } from "@/lib/collab/model";
import { sharingUntilFor } from "@/lib/collab/model";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import { distanceMeters } from "@/lib/domain/text";

async function readJson(response: Response): Promise<Record<string, unknown>> {
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) throw new Error(typeof body?.error === "string" ? body.error : "Something went wrong.");
  return body ?? {};
}

export function useTripCollab(mapId: string | null) {
  const [members, setMembers] = useState<CollabMember[]>([]);
  const [invites, setInvites] = useState<CollabInvite[]>([]);
  const [role, setRole] = useState<MemberRole>("owner");
  const [pins, setPins] = useState<PersonPin[]>([]);
  const [mode, setMode] = useState<ShareWindow>("off");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const modeRef = useRef(mode);
  const noteRef = useRef(note);
  const lastSent = useRef<{ at: number; lat: number; lng: number } | null>(null);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    noteRef.current = note;
  }, [note]);

  useEffect(() => {
    if (!mapId) return;
    let cancel = false;
    async function load() {
      try {
        const [people, locations] = await Promise.all([
          fetch(`/api/maps/${mapId}/members`).then(readJson),
          fetch(`/api/maps/${mapId}/locations`).then(readJson),
        ]);
        if (cancel) return;
        if (Array.isArray(people.members)) setMembers(people.members as CollabMember[]);
        if (Array.isArray(people.invites)) setInvites(people.invites as CollabInvite[]);
        if (people.role === "owner" || people.role === "editor" || people.role === "viewer") setRole(people.role);
        if (Array.isArray(locations.locations)) setPins(locations.locations as PersonPin[]);
      } catch {
        if (!cancel) setStatus("People on this trip could not be loaded.");
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 15000);
    const onFocus = () => {
      if (document.visibilityState !== "hidden") void load();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    const stop = subscribeMapChanges(mapId, () => void load());
    return () => {
      cancel = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
      stop();
    };
  }, [mapId]);

  useEffect(() => {
    if (!mapId || mode === "off" || !navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const last = lastSent.current;
        const moved = last ? distanceMeters({ lat: last.lat, lng: last.lng }, { lat, lng }) : Number.POSITIVE_INFINITY;
        if (last && Date.now() - last.at < 15000 && moved < 15) return;
        lastSent.current = { at: Date.now(), lat, lng };
        void fetch(`/api/maps/${mapId}/locations`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            lat,
            lng,
            accuracy_m: position.coords.accuracy,
            sharing_until: sharingUntilFor(modeRef.current),
            status_note: noteRef.current,
          }),
        });
      },
      () => setStatus("Location is blocked in this browser."),
      { enableHighAccuracy: true, maximumAge: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, [mapId, mode]);

  async function reloadPins() {
    if (!mapId) return;
    const locations = await fetch(`/api/maps/${mapId}/locations`).then(readJson);
    if (Array.isArray(locations.locations)) setPins(locations.locations as PersonPin[]);
  }

  async function chooseMode(next: ShareWindow) {
    if (!mapId) return;
    setMode(next);
    setStatus(null);
    if (next === "off") {
      await fetch(`/api/maps/${mapId}/locations`, { method: "DELETE" });
      await reloadPins();
      return;
    }
    await ping(next);
  }

  async function ping(windowMode: ShareWindow = mode) {
    if (!mapId) return;
    if (!navigator.geolocation) {
      setStatus("Location is blocked in this browser.");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const until =
          windowMode === "off" ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : sharingUntilFor(windowMode);
        void fetch(`/api/maps/${mapId}/locations`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            sharing_until: until,
            status_note: noteRef.current,
          }),
        })
          .then(() => reloadPins())
          .then(() => setStatus(null))
          .catch(() => setStatus("Could not update your location."))
          .finally(() => setBusy(false));
      },
      () => {
        setBusy(false);
        setStatus("Location is blocked in this browser.");
      },
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  }

  async function createLink(inviteRole: InviteRole) {
    if (!mapId) return;
    setBusy(true);
    setStatus(null);
    try {
      await fetch(`/api/maps/${mapId}/invites`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role: inviteRole }),
      }).then(readJson);
      const people = await fetch(`/api/maps/${mapId}/members`).then(readJson);
      if (Array.isArray(people.invites)) setInvites(people.invites as CollabInvite[]);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not create an invite.");
    } finally {
      setBusy(false);
    }
  }

  async function resetLink(invite: CollabInvite) {
    if (!mapId) return;
    setBusy(true);
    setStatus(null);
    try {
      await fetch(`/api/maps/${mapId}/invites/${invite.id}`, { method: "DELETE" }).then(readJson);
      await fetch(`/api/maps/${mapId}/invites`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ role: invite.role }),
      }).then(readJson);
      const people = await fetch(`/api/maps/${mapId}/members`).then(readJson);
      if (Array.isArray(people.invites)) setInvites(people.invites as CollabInvite[]);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not reset the link.");
    } finally {
      setBusy(false);
    }
  }

  async function removePerson(userId: string) {
    if (!mapId) return;
    setBusy(true);
    setStatus(null);
    try {
      await fetch(`/api/maps/${mapId}/members/${userId}`, { method: "DELETE" }).then(readJson);
      const people = await fetch(`/api/maps/${mapId}/members`).then(readJson);
      if (Array.isArray(people.members)) setMembers(people.members as CollabMember[]);
      await reloadPins();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update people on this trip.");
    } finally {
      setBusy(false);
    }
  }

  return {
    members,
    invites,
    role,
    pins,
    mode,
    note,
    setNote,
    status,
    busy,
    chooseMode,
    ping,
    createLink,
    resetLink,
    removePerson,
  };
}
