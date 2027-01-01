import { usedOnTripsText } from "@via-mx/shared/domain/trip-places";
import type { AtlasSnapshot } from "@via-mx/shared/domain/types";
import { useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { PeopleButton } from "@/components/atlas/PeopleSheet";
import { UnderlineTabs } from "@/components/atlas/UnderlineTabs";
import type { CollabMember } from "@via-mx/shared/collab/model";
import { tripsUsing } from "@/lib/atlas/load-atlas";
import { useTheme } from "@/providers/ThemeProvider";

type JournalTab = "places" | "days" | "plan" | "today" | "visited";

export function SheetBodyHeader({
  snapshot,
  members,
  journalTab,
  journalOptions,
  onJournalTab,
  onPeople,
  onShowList,
  onDeleteMap,
  sheetFull,
  deleting,
}: {
  snapshot: AtlasSnapshot;
  members: CollabMember[];
  journalTab: JournalTab;
  journalOptions: { id: JournalTab; label: string }[];
  onJournalTab: (tab: JournalTab) => void;
  onPeople: () => void;
  onShowList: () => void;
  onDeleteMap?: () => void;
  sheetFull?: boolean;
  deleting?: boolean;
}) {
  const theme = useTheme();
  const router = useRouter();

  async function confirmDelete() {
    const warning = usedOnTripsText(await tripsUsing({ mapId: snapshot.map.id }), "map");
    Alert.alert(`Delete ${snapshot.map.title}?`, ["This removes the map and all of its places for you.", warning].filter(Boolean).join(" "), [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: onDeleteMap },
    ]);
  }

  return (
    <View style={[styles.wrap, { borderBottomColor: theme.hairline }]}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {sheetFull ? (
                <Text style={[styles.eyebrow, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>
                  {snapshot.map.isEverywhere ? "All your maps" : snapshot.map.kind === "trip" ? "Trip" : "City"}
                  {snapshot.map.destination ? ` · ${snapshot.map.destination}` : ""}
                </Text>
              ) : null}
              <Pressable onPress={onShowList}>
                <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: sheetFull ? 22 : 18 }} numberOfLines={2}>
                  {snapshot.map.title}
                </Text>
              </Pressable>
              {(snapshot.map.memberCount ?? 1) > 1 ? (
                <Text style={{ color: theme.muted, fontSize: 12, fontFamily: "System" }}>
                  Shared · {snapshot.map.memberCount} people
                </Text>
              ) : null}
              <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 13, marginTop: 4 }}>
                {snapshot.places.length} places · {snapshot.places.filter((place) => place.visited).length} visited
                {snapshot.map.kind === "trip" ? ` · ${snapshot.days.length} days` : ""}
              </Text>
              <View style={styles.mapActions}>
                <Pressable onPress={onShowList} accessibilityRole="button">
                  <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>
                    {snapshot.map.kind === "trip" ? "All trips" : "All cities"}
                  </Text>
                </Pressable>
                {snapshot.map.kind === "trip" ? (
                  <Pressable onPress={() => router.push({ pathname: "/route-editor", params: { mapId: snapshot.map.id } })}>
                    <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Edit route</Text>
                  </Pressable>
                ) : null}
                {onDeleteMap ? (
                  <Pressable disabled={deleting} onPress={() => void confirmDelete()}>
                    <Text style={{ color: theme.accent, fontFamily: "System", fontSize: 14 }}>Delete map</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            {snapshot.map.isEverywhere ? null : <PeopleButton members={members} onPress={onPeople} />}
          </View>
          <UnderlineTabs value={journalTab} options={journalOptions} onChange={(id) => onJournalTab(id as JournalTab)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 8 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  eyebrow: { fontSize: 12, letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 4 },
  mapActions: { flexDirection: "row", gap: 12, marginTop: 8 },
});