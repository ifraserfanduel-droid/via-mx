import type { AtlasSnapshot, ClientMap } from "@via-mx/shared/domain/types";
import { useRouter } from "expo-router";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";

import { MapSwitcher } from "@/components/atlas/MapSwitcher";
import { RouteBar } from "@/components/atlas/RouteBar";
import { useTheme } from "@/providers/ThemeProvider";

export function TripChrome({
  snapshot,
  maps,
  mapSwitcherOpen,
  onMapSwitcherOpen,
  onMapSwitcherClose,
  onSelectMap,
  onNewTrip,
  onDeleteMap,
  deleting,
}: {
  snapshot: AtlasSnapshot;
  maps: ClientMap[];
  mapSwitcherOpen: boolean;
  onMapSwitcherOpen: () => void;
  onMapSwitcherClose: () => void;
  onSelectMap: (id: string) => void;
  onNewTrip: () => void;
  onDeleteMap: () => void;
  deleting?: boolean;
}) {
  const theme = useTheme();
  const router = useRouter();
  const map = snapshot.map;

  function confirmDelete() {
    Alert.alert("Delete this trip?", "This removes the map and all of its places for you.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: onDeleteMap },
    ]);
  }

  return (
    <>
      <View style={[styles.row, { borderBottomColor: theme.hairline }]}>
        <Pressable onPress={onMapSwitcherOpen} style={styles.titleBlock}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]} numberOfLines={1}>
            {map.title}
          </Text>
          <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 13 }} numberOfLines={1}>
            {map.destination ?? "Trip"}
            {map.startDate && map.endDate ? ` · ${map.startDate} → ${map.endDate}` : ""}
          </Text>
        </Pressable>
        <View style={styles.actions}>
          <Pressable onPress={() => router.push({ pathname: "/route-editor", params: { mapId: map.id } })}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 13 }}>Route</Text>
          </Pressable>
          <Pressable disabled={deleting} onPress={confirmDelete}>
            <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 13 }}>Delete</Text>
          </Pressable>
        </View>
      </View>
      <RouteBar map={map} />
      <MapSwitcher
        visible={mapSwitcherOpen}
        title="Your maps"
        maps={maps}
        currentId={map.id}
        onClose={onMapSwitcherClose}
        onSelect={onSelectMap}
        onNewTrip={onNewTrip}
      />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
    borderBottomWidth: 1,
  },
  titleBlock: { flex: 1, minWidth: 0 },
  title: { fontSize: 22 },
  actions: { flexDirection: "row", gap: 12, paddingTop: 4 },
});