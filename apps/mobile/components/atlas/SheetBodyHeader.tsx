import type { AtlasSnapshot, ClientMap } from "@via-mx/shared/domain/types";
import { useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { MapSwitcher } from "@/components/atlas/MapSwitcher";
import { PeopleButton } from "@/components/atlas/PeopleSheet";
import { UnderlineTabs } from "@/components/atlas/UnderlineTabs";
import { AtlasViewTabs, type AtlasView } from "@/components/shell/AtlasViewTabs";
import type { CollabMember } from "@via-mx/shared/collab/model";
import type { SavedCity } from "@/lib/maps/saved-cities";
import { useTheme } from "@/providers/ThemeProvider";

type JournalTab = "places" | "days" | "plan" | "today" | "visited";

export function SheetBodyHeader({
  view,
  onView,
  snapshot,
  maps,
  members,
  journalTab,
  journalOptions,
  onJournalTab,
  onProfile,
  onPeople,
  hereId,
  savedCities,
  onSelectCity,
  mapSwitcherOpen,
  onMapSwitcherOpen,
  onMapSwitcherClose,
  onSelectMap,
  onUseLocation,
  onAddPlace,
  onNewTrip,
  onDeleteMap,
  sheetFull,
  deleting,
}: {
  view: AtlasView;
  onView: (view: AtlasView) => void;
  snapshot: AtlasSnapshot | null;
  maps: ClientMap[];
  members: CollabMember[];
  journalTab: JournalTab;
  journalOptions: { id: JournalTab; label: string }[];
  onJournalTab: (tab: JournalTab) => void;
  onProfile: () => void;
  onPeople: () => void;
  hereId: string | null;
  savedCities: SavedCity[];
  onSelectCity: (city: SavedCity) => void;
  mapSwitcherOpen: boolean;
  onMapSwitcherOpen: () => void;
  onMapSwitcherClose: () => void;
  onSelectMap: (id: string) => void;
  onUseLocation: () => void;
  onAddPlace: (name: string) => void;
  onNewTrip: () => void;
  onDeleteMap?: () => void;
  sheetFull?: boolean;
  deleting?: boolean;
}) {
  const theme = useTheme();
  const router = useRouter();

  function confirmDelete() {
    if (!snapshot) return;
    Alert.alert(`Delete ${snapshot.map.title}?`, "This removes the map and all of its places for you.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: onDeleteMap },
    ]);
  }

  return (
    <View style={[styles.wrap, { borderBottomColor: theme.hairline }]}>
      <View style={styles.viewRow}>
        <AtlasViewTabs value={view} onChange={onView} />
        <Pressable onPress={onProfile} accessibilityRole="button">
          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Profile</Text>
        </Pressable>
      </View>
      {snapshot && view !== "discover" ? (
        <>
          <View style={styles.titleRow}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {sheetFull ? (
                <Text style={[styles.eyebrow, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>
                  {snapshot.map.kind === "trip" ? "Trip" : "City"}
                  {snapshot.map.destination ? ` · ${snapshot.map.destination}` : ""}
                </Text>
              ) : null}
              <Pressable onPress={onMapSwitcherOpen}>
                <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: sheetFull ? 22 : 18 }} numberOfLines={2}>
                  {snapshot.map.title}
                </Text>
              </Pressable>
              {(snapshot.map.memberCount ?? 1) > 1 ? (
                <Text style={{ color: theme.muted, fontSize: 12, fontFamily: "PixelifySans_400Regular" }}>
                  Shared · {snapshot.map.memberCount} people
                </Text>
              ) : null}
              <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 13, marginTop: 4 }}>
                {snapshot.places.length} places · {snapshot.places.filter((place) => place.visited).length} visited
                {snapshot.map.kind === "trip" ? ` · ${snapshot.days.length} days` : ""}
              </Text>
              <View style={styles.mapActions}>
                <Pressable onPress={onMapSwitcherOpen} accessibilityRole="button">
                  <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>
                    {snapshot.map.kind === "trip" ? "Change trip" : "Change city"}
                  </Text>
                </Pressable>
                {snapshot.map.kind === "trip" ? (
                  <Pressable onPress={() => router.push({ pathname: "/route-editor", params: { mapId: snapshot.map.id } })}>
                    <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Edit route</Text>
                  </Pressable>
                ) : null}
                {onDeleteMap ? (
                  <Pressable disabled={deleting} onPress={confirmDelete}>
                    <Text style={{ color: theme.accent, fontFamily: "PixelifySans_400Regular", fontSize: 14 }}>Delete map</Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
            <PeopleButton members={members} onPress={onPeople} />
          </View>
          <MapSwitcher
            visible={mapSwitcherOpen}
            title={view === "trips" ? "Your trips" : "Your cities"}
            tripsFirst={view === "trips"}
            hereId={hereId}
            savedCities={savedCities}
            onSelectCity={onSelectCity}
            maps={maps}
            currentId={snapshot.map.id}
            onClose={onMapSwitcherClose}
            onSelect={onSelectMap}
            onUseLocation={onUseLocation}
            onAddPlace={onAddPlace}
            onNewTrip={onNewTrip}
          />
          <UnderlineTabs value={journalTab} options={journalOptions} onChange={(id) => onJournalTab(id as JournalTab)} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 8 },
  viewRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 8 },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 16, paddingTop: 8 },
  eyebrow: { fontSize: 12, letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 4 },
  mapActions: { flexDirection: "row", gap: 12, marginTop: 8 },
});