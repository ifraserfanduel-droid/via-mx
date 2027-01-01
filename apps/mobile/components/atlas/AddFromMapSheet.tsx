import { ownLists } from "@via-mx/shared/domain/trip-places";
import type { AtlasSnapshot, ListRecord, PlaceRecord, PlaceSearchResult } from "@via-mx/shared/domain/types";
import { useEffect, useState, useMemo } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import { ModalScreen } from "@/components/ui/ModalScreen";

import { HeardFrom, emptyHeard, heardSource } from "@/components/atlas/HeardFrom";
import { nearbyPlace } from "@/lib/google/places";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export type MapPick =
  | { status: "loading"; label: string; point: { lat: number; lng: number } }
  | { status: "ready"; place: PlaceSearchResult; point: { lat: number; lng: number } }
  | { status: "error"; message: string; point: { lat: number; lng: number } };

export function AddFromMapSheet({
  visible,
  pick,
  snapshot,
  busy,
  onClose,
  onSave,
}: {
  visible: boolean;
  pick: MapPick | null;
  snapshot: AtlasSnapshot;
  busy?: boolean;
  onClose: () => void;
  onSave: (input: {
    listId: string;
    newListName?: string;
    name: string;
    lat: number;
    lng: number;
    address: string | null;
    googlePlaceId: string;
    notes?: string;
  }) => void;
}) {
  const theme = useTheme();
  const lists = useMemo(() => ownLists(snapshot.lists), [snapshot.lists]);
  const [listId, setListId] = useState(lists[0]?.id ?? "new");
  const [newListName, setNewListName] = useState("");
  const [notes, setNotes] = useState("");
  const [heard, setHeard] = useState(emptyHeard);
  const [nudge, setNudge] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      setListId(lists[0]?.id ?? "new");
      setNewListName("");
      setNotes("");
      setHeard(emptyHeard);
      setNudge(false);
      setError(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [visible, lists]);

  const saved: PlaceRecord | null =
    pick?.status === "ready"
      ? (snapshot.places.find(
          (place) =>
            place.googlePlaceId === pick.place.googlePlaceId ||
            (Math.abs(place.lat - pick.place.lat) < 0.0001 && Math.abs(place.lng - pick.place.lng) < 0.0001),
        ) ?? null)
      : null;

  function submit() {
    if (!pick || pick.status !== "ready") return;
    if (listId === "new" && !newListName.trim()) {
      setError("Name your new list.");
      return;
    }
    if (listId !== "new" && !listId) {
      setError("Create a list first.");
      return;
    }
    if (!heardSource(heard) && !nudge) {
      setNudge(true);
      return;
    }
    onSave({
      listId,
      newListName: listId === "new" ? newListName.trim() : undefined,
      name: pick.place.name,
      lat: pick.place.lat,
      lng: pick.place.lng,
      address: pick.place.address,
      googlePlaceId: pick.place.googlePlaceId,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={styles.header}>
          <CloseHitTarget
            onPress={onClose}
            label="Cancel"
            textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}
            style={{ alignItems: "flex-start" }}
          />
          <Text style={[styles.title, { fontFamily: "Silkscreen_700Bold", color: theme.text }]}>
            {pick?.status === "loading" ? pick.label : "Add this spot"}
          </Text>
          <View style={{ width: 48 }} />
        </View>
        {!pick ? (
          <Text style={{ color: theme.muted, padding: 16 }}>Long-press the map to pick a spot.</Text>
        ) : pick.status === "loading" ? (
          <View style={styles.center}>
            <ActivityIndicator color={theme.accent} />
            <Text style={{ color: theme.muted, marginTop: 12, fontFamily: "System" }}>Fetching the place…</Text>
          </View>
        ) : pick.status === "error" ? (
          <Text style={{ color: theme.accent, padding: 16, fontFamily: "System" }}>{pick.message}</Text>
        ) : (
          <ScrollView contentContainerStyle={styles.body}>
            <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: 22 }}>{pick.place.name}</Text>
            {pick.place.address ? (
              <Text style={{ color: theme.muted, marginTop: 4, fontFamily: "System" }}>{pick.place.address}</Text>
            ) : null}
            {pick.place.rating != null ? (
              <Text style={{ color: theme.text, marginTop: 8, fontFamily: "System" }}>
                {pick.place.rating.toFixed(1)}
                {pick.place.userRatingsTotal ? ` · ${pick.place.userRatingsTotal} reviews` : ""}
              </Text>
            ) : null}
            {saved ? (
              <Text style={{ color: theme.muted, marginTop: 8, fontFamily: "PixelifySans_600SemiBold" }}>Already on this map.</Text>
            ) : null}
            <Text style={[styles.label, { color: theme.lilac }]}>List</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listRow}>
              {lists.map((list: ListRecord) => (
                <Pressable
                  key={list.id}
                  onPress={() => setListId(list.id)}
                  style={[styles.chip, { borderColor: listId === list.id ? theme.accent : theme.hairline }]}
                >
                  <Text style={{ color: theme.text }}>{list.name}</Text>
                </Pressable>
              ))}
              <Pressable
                onPress={() => setListId("new")}
                style={[styles.chip, { borderColor: listId === "new" ? theme.accent : theme.hairline }]}
              >
                <Text style={{ color: theme.text }}>+ New list</Text>
              </Pressable>
            </ScrollView>
            {listId === "new" ? (
              <TextInput
                value={newListName}
                onChangeText={setNewListName}
                placeholder="List name"
                placeholderTextColor={theme.muted}
                style={[styles.notes, { borderColor: theme.hairline, color: theme.text, minHeight: 44 }]}
              />
            ) : null}
            <HeardFrom value={heard} onChange={setHeard} nudge={nudge} />
            <Text style={[styles.label, { color: theme.lilac }]}>Notes</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Optional note"
              placeholderTextColor={theme.muted}
              multiline
              style={[styles.notes, { borderColor: theme.hairline, color: theme.text }]}
            />
            {error ? <Text style={{ color: theme.accent }}>{error}</Text> : null}
            <Pressable
              disabled={busy || Boolean(saved)}
              onPress={submit}
              style={[styles.save, { backgroundColor: theme.accent, opacity: busy || saved ? 0.5 : 1 }]}
            >
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>{saved ? "Already saved" : "Add to list"}</Text>
            </Pressable>
          </ScrollView>
        )}
      </ModalScreen>
    </AppModal>
  );
}

export async function resolveMapPick(point: { lat: number; lng: number }): Promise<MapPick> {
  try {
    const place = await nearbyPlace(point.lat, point.lng);
    return { status: "ready", place, point };
  } catch (reason) {
    return {
      status: "error",
      message: reason instanceof Error ? reason.message : "Could not load this spot.",
      point,
    };
  }
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 },
  title: { fontSize: 18 },
  center: { padding: 32, alignItems: "center" },
  body: { padding: 16, gap: 10, paddingBottom: 40 },
  label: { fontFamily: "PixelifySans_600SemiBold", fontSize: 12, textTransform: "uppercase", marginTop: 8 },
  listRow: { gap: 8, paddingVertical: 4 },
  chip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 6 },
  notes: { borderWidth: 2, borderRadius: 2, padding: 12, minHeight: 72, fontFamily: "System", textAlignVertical: "top" },
  save: { borderRadius: 2, paddingVertical: 14, alignItems: "center", marginTop: 8 },
});