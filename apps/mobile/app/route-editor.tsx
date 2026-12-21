import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useHardwareBack } from "@/hooks/useHardwareBack";
import { ModalScreen } from "@/components/ui/ModalScreen";

import { emptyStop, freshDraft, RouteEditor, type RouteDraft } from "@/components/profile/RouteEditor";
import { loadAtlasSnapshot } from "@/lib/atlas/load-atlas";
import { patchMap } from "@/lib/atlas/writes";
import type { TripBrief } from "@via-mx/shared/domain/types";
import { normalizeTripBrief } from "@via-mx/shared/profile/model";
import { useAuth } from "@/providers/AuthProvider";
import { useTheme } from "@/providers/ThemeProvider";

function briefToDraft(brief: TripBrief): RouteDraft {
  const stops =
    (brief.stops ?? []).length > 0
      ? (brief.stops ?? []).map((stop) => ({
          id: stop.id,
          name: stop.name,
          startDate: stop.startDate ?? "",
          endDate: stop.endDate ?? "",
          stayName: stop.stayName ?? "",
        }))
      : [emptyStop()];
  return {
    tripType: brief.tripType ?? "city",
    arrivalPlace: brief.arrival?.place ?? "",
    arrivalDate: brief.arrival?.date ?? "",
    departurePlace: brief.departure?.place ?? "",
    departureDate: brief.departure?.date ?? "",
    departureTouched: Boolean(brief.departure?.place),
    stops,
  };
}

function draftToBrief(draft: RouteDraft, existing: TripBrief): TripBrief {
  const prevStops = new Map((existing.stops ?? []).map((stop) => [stop.id, stop]));
  return normalizeTripBrief({
    ...existing,
    tripType: draft.tripType,
    arrival: draft.arrivalPlace.trim()
      ? {
          place: draft.arrivalPlace.trim(),
          date: draft.arrivalDate || existing.arrival?.date,
          lat: existing.arrival?.lat,
          lng: existing.arrival?.lng,
        }
      : existing.arrival ?? null,
    departure: draft.departurePlace.trim()
      ? {
          place: draft.departurePlace.trim(),
          date: draft.departureDate || existing.departure?.date,
          lat: existing.departure?.lat,
          lng: existing.departure?.lng,
        }
      : existing.departure ?? null,
    stops: draft.stops
      .filter((stop) => stop.name.trim())
      .map((stop) => {
        const prev = prevStops.get(stop.id);
        return {
          id: stop.id,
          name: stop.name.trim(),
          startDate: stop.startDate || undefined,
          endDate: stop.endDate || undefined,
          stayName: stop.stayName.trim() || undefined,
          lat: prev?.lat,
          lng: prev?.lng,
        };
      }),
  });
}

export default function RouteEditorScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { mapId } = useLocalSearchParams<{ mapId: string }>();
  const { loading, session, user } = useAuth();
  const [draft, setDraft] = useState<RouteDraft>(() => freshDraft());
  const [busy, setBusy] = useState(false);
  const [bootError, setBootError] = useState<string | null>(null);
  const id = Array.isArray(mapId) ? mapId[0] : mapId;

  const load = useCallback(async () => {
    if (!id) return;
    setBootError(null);
    try {
      const snapshot = await loadAtlasSnapshot(id);
      setDraft(briefToDraft(snapshot.map.tripBrief));
    } catch (error) {
      setBootError(error instanceof Error ? error.message : "Could not load trip.");
    }
  }, [id]);

  useEffect(() => {
    if (!user || !id) return;
    const timer = setTimeout(() => {
      void load();
    }, 0);
    return () => clearTimeout(timer);
  }, [user, id, load]);

  async function save() {
    if (!user || !id) return;
    setBusy(true);
    setBootError(null);
    const snapshot = await loadAtlasSnapshot(id);
    try {
      await patchMap(user.id, id, {
        tripBrief: draftToBrief(draft, snapshot.map.tripBrief),
      });
      router.back();
    } catch (error) {
      setBootError(error instanceof Error ? error.message : "Could not save route.");
    } finally {
      setBusy(false);
    }
  }

  const onHardwareBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return true;
    }
    return false;
  }, [router]);

  useHardwareBack(onHardwareBack);

  if (!loading && !session) return <Redirect href="/login" />;
  if (loading || !id) {
    return (
      <View style={[styles.centered, { backgroundColor: theme.bg }]}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  return (
    <ModalScreen style={{ backgroundColor: theme.bg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()}>
          <Text style={{ color: theme.muted }}>Back</Text>
        </Pressable>
        <Text style={{ fontFamily: "Silkscreen_700Bold", fontSize: 20, color: theme.text }}>Edit route</Text>
        <Pressable disabled={busy} onPress={() => void save()}>
          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>{busy ? "Saving…" : "Save"}</Text>
        </Pressable>
      </View>
      {bootError ? <Text style={{ color: theme.accent, paddingHorizontal: 16 }}>{bootError}</Text> : null}
      <ScrollView contentContainerStyle={styles.scroll}>
        <RouteEditor draft={draft} onChange={setDraft} />
      </ScrollView>
    </ModalScreen>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  scroll: { padding: 16, paddingBottom: 40 },
});