import type { SavedPlace } from "@via-mx/shared/domain/trip-places";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { AppModal } from "@/components/ui/AppModal";
import { loadSavedNearby } from "@/lib/atlas/load-atlas";
import { useTheme } from "@/providers/ThemeProvider";

const NONE: SavedPlace[] = [];

/** Your saved places near the open trip that it doesn't use yet. */
export function useSavedNearby(userId: string | null, snapshot: AtlasSnapshot | null, canEdit: boolean): SavedPlace[] {
  const trip = userId && canEdit && snapshot?.linksPlaces ? snapshot : null;
  const [found, setFound] = useState<{ tripId: string; places: SavedPlace[] } | null>(null);
  useEffect(() => {
    if (!trip || !userId) return;
    let open = true;
    loadSavedNearby(userId, trip)
      .then((places) => {
        if (open) setFound({ tripId: trip.map.id, places });
      })
      .catch(() => {
        // Only an offer. The trip works without it, and it is tried again on the next change.
      });
    return () => {
      open = false;
    };
  }, [trip, userId]);
  return trip && found?.tripId === trip.map.id ? found.places : NONE;
}

export function SavedNearby({ count, onOpen }: { count: number; onOpen: () => void }) {
  const theme = useTheme();
  if (count === 0) return null;
  return (
    <View style={[styles.banner, { backgroundColor: theme.map }]}>
      <Text style={[styles.bannerText, { color: theme.text }]}>{nearbyLabel(count)}</Text>
      <Pressable onPress={onOpen} accessibilityRole="button" style={[styles.button, { backgroundColor: theme.accent }]}>
        <Text style={[styles.buttonText, { color: theme.accentInk }]}>Choose</Text>
      </Pressable>
    </View>
  );
}

export function SavedPlacesSheet({ places, onAdd, onClose }: { places: SavedPlace[]; onAdd: (ids: string[]) => void; onClose: () => void }) {
  const theme = useTheme();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());

  function toggle(id: string) {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    setChosen(next);
  }

  return (
    <AppModal visible transparent animationType="fade" onClose={onClose}>
      <View style={styles.screen}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close saved places" />
        <View style={[styles.card, { backgroundColor: theme.bg, borderColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text }]}>{nearbyLabel(places.length)}</Text>
          <Text style={{ color: theme.muted, fontSize: 14 }}>Tick the ones you want on this trip. They stay in your city too.</Text>
          <ScrollView style={styles.list}>
            {places.map((place) => {
              const on = chosen.has(place.id);
              return (
                <Pressable key={place.id} onPress={() => toggle(place.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={place.name} style={styles.row}>
                  <View style={[styles.box, { borderColor: on ? theme.accent : theme.hairline, backgroundColor: on ? theme.accent : "transparent" }]}>
                    {on ? <Text style={{ color: theme.accentInk, fontSize: 15, fontWeight: "700" }}>✓</Text> : null}
                  </View>
                  <StoredIcon value={place.icon} size={22} />
                  <View style={styles.names}>
                    <Text style={[styles.name, { color: theme.text }]} numberOfLines={1}>
                      {place.name}
                    </Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }} numberOfLines={1}>
                      {[place.list, place.city].filter(Boolean).join(" · ")}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.actions}>
            <Pressable onPress={() => onAdd(chosen.size > 0 ? [...chosen] : places.map((place) => place.id))} accessibilityRole="button" style={[styles.button, styles.add, { backgroundColor: theme.accent }]}>
              <Text style={[styles.buttonText, { color: theme.accentInk }]}>{addLabel(chosen.size, places.length)}</Text>
            </Pressable>
            <Pressable onPress={onClose} accessibilityRole="button" style={[styles.button, styles.later, { borderColor: theme.hairline }]}>
              <Text style={[styles.buttonText, { color: theme.text }]}>Not now</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </AppModal>
  );
}

function nearbyLabel(count: number): string {
  return count === 1 ? "You have 1 saved place near here" : `You have ${count} saved places near here`;
}

function addLabel(chosen: number, total: number): string {
  if (chosen === 0) return total === 1 ? "Add it" : `Add all ${total}`;
  return chosen === 1 ? "Add 1 place" : `Add ${chosen} places`;
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 2, padding: 12 },
  bannerText: { flex: 1, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  button: { minHeight: 44, borderRadius: 2, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  buttonText: { fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  screen: { flex: 1, justifyContent: "center", paddingHorizontal: 20, backgroundColor: "rgba(0,0,0,0.35)" },
  card: { maxHeight: "75%", borderWidth: 2, borderRadius: 2, padding: 16, gap: 10 },
  title: { fontFamily: "PixelifySans_600SemiBold", fontSize: 18 },
  list: { flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 54 },
  box: { width: 24, height: 24, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  names: { flex: 1 },
  name: { fontFamily: "PixelifySans_600SemiBold", fontSize: 15 },
  actions: { flexDirection: "row", gap: 10 },
  add: { flex: 1 },
  later: { borderWidth: 2 },
});
