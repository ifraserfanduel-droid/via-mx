import type { CollabMember, MemberRole, PersonPin, ShareWindow } from "@via-mx/shared/collab/model";
import { sharingUntilFor } from "@via-mx/shared/collab/model";
import { distanceMeters } from "@via-mx/shared/domain/text";
import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

import {
  clearMemberLocation,
  labelForUser,
  listLocationPins,
  listTripPeople,
  removeMapMember,
  saveMemberLocation,
} from "@/lib/collab/collab-data";
import { subscribeMapChanges } from "@/lib/collab/realtime";
import type { User } from "@supabase/supabase-js";

export function useTripCollab(mapId: string | null, user: User | null) {
  const [members, setMembers] = useState<CollabMember[]>([]);
  const [role, setRole] = useState<MemberRole>("owner");
  const [pins, setPins] = useState<PersonPin[]>([]);
  const [mode, setMode] = useState<ShareWindow>("off");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const modeRef = useRef(mode);
  const noteRef = useRef(note);
  const lastSent = useRef<{ at: number; lat: number; lng: number } | null>(null);

  const yourLabel = user ? labelForUser(user) : "Traveler";
  const userId = user?.id ?? null;

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    noteRef.current = note;
  }, [note]);

  const reload = useCallback(async () => {
    if (!mapId || !userId) return;
    try {
      const [people, locations] = await Promise.all([
        listTripPeople(mapId, userId, yourLabel),
        listLocationPins(mapId, userId, yourLabel),
      ]);
      setMembers(people.members);
      setRole(people.role);
      setPins(locations);
      setStatus(null);
    } catch {
      setStatus("People on this trip could not be loaded.");
    }
  }, [mapId, userId, yourLabel]);

  useEffect(() => {
    if (!mapId || !userId) return;
    let cancel = false;
    async function load() {
      if (cancel) return;
      await reload();
    }
    void load();
    const timer = setInterval(() => void reload(), 15000);
    const onAppState = (next: AppStateStatus) => {
      if (next === "active") void reload();
    };
    const appSub = AppState.addEventListener("change", onAppState);
    const stop = subscribeMapChanges(mapId, () => void reload());
    return () => {
      cancel = true;
      clearInterval(timer);
      appSub.remove();
      stop();
    };
  }, [mapId, userId, reload]);

  useEffect(() => {
    if (!mapId || !userId || mode === "off") return;
    let watchSub: Location.LocationSubscription | null = null;
    let cancelled = false;

    void (async () => {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (cancelled || perm !== Location.PermissionStatus.GRANTED) {
        if (!cancelled) setStatus("Location is turned off for Via-MX.");
        return;
      }
      watchSub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, timeInterval: 15000, distanceInterval: 15 },
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const last = lastSent.current;
          const moved = last ? distanceMeters({ lat: last.lat, lng: last.lng }, { lat, lng }) : Number.POSITIVE_INFINITY;
          if (last && Date.now() - last.at < 15000 && moved < 15) return;
          lastSent.current = { at: Date.now(), lat, lng };
          void saveMemberLocation(mapId, userId, yourLabel, {
            lat,
            lng,
            accuracyM: position.coords.accuracy,
            sharingUntil: sharingUntilFor(modeRef.current),
            statusNote: noteRef.current,
          }).catch(() => setStatus("Could not update your location."));
        },
      );
    })();

    return () => {
      cancelled = true;
      watchSub?.remove();
    };
  }, [mapId, userId, mode, yourLabel]);

  async function reloadPins() {
    if (!mapId || !userId) return;
    const locations = await listLocationPins(mapId, userId, yourLabel);
    setPins(locations);
  }

  async function chooseMode(next: ShareWindow) {
    if (!mapId || !userId) return;
    setMode(next);
    setStatus(null);
    if (next === "off") {
      await clearMemberLocation(mapId, userId);
      await reloadPins();
      return;
    }
    await ping(next);
  }

  async function ping(windowMode: ShareWindow = mode) {
    if (!mapId || !userId) return;
    setBusy(true);
    const { status: perm } = await Location.requestForegroundPermissionsAsync();
    if (perm !== Location.PermissionStatus.GRANTED) {
      setBusy(false);
      setStatus("Location is turned off for Via-MX.");
      return;
    }
    try {
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const until =
        windowMode === "off" ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : sharingUntilFor(windowMode);
      await saveMemberLocation(mapId, userId, yourLabel, {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracyM: position.coords.accuracy,
        sharingUntil: until,
        statusNote: noteRef.current,
      });
      await reloadPins();
      setStatus(null);
    } catch {
      setStatus("Could not update your location.");
    } finally {
      setBusy(false);
    }
  }

  async function removePerson(targetUserId: string) {
    if (!mapId) return;
    setBusy(true);
    setStatus(null);
    try {
      await removeMapMember(mapId, targetUserId);
      await reload();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not update people on this trip.");
    } finally {
      setBusy(false);
    }
  }

  return {
    members,
    role,
    pins,
    mode,
    note,
    setNote,
    status,
    busy,
    chooseMode,
    ping,
    removePerson,
    reload,
  };
}