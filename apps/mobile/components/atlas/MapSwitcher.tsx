import type { ClientMap } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export function MapSwitcher({
  visible,
  title,
  maps,
  currentId,
  onClose,
  onSelect,
  onUseLocation,
  onAddPlace,
  onNewTrip,
  onNewMap,
}: {
  visible: boolean;
  title: string;
  maps: ClientMap[];
  currentId: string | null;
  onClose: () => void;
  onSelect: (mapId: string) => void;
  onUseLocation?: () => void;
  onAddPlace?: (name: string) => void;
  onNewTrip: () => void;
  onNewMap?: () => void;
}) {
  const theme = useTheme();
  const [placeName, setPlaceName] = useState("");
  const addPlace = () => {
    const name = placeName.trim();
    if (!name) return;
    setPlaceName("");
    onAddPlace?.(name);
  };
  const hometown = maps.filter((map) => map.kind === "hometown");
  const trips = maps.filter((map) => map.kind === "trip");

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <View style={[styles.safe, { backgroundColor: theme.bg }]}>
        <View style={styles.header}>
          <CloseHitTarget onPress={onClose} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 16 }} />
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>{title}</Text>
          <View style={{ width: 48 }} />
        </View>
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          <Text style={[styles.section, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>Local</Text>
          {hometown.map((map) => (
            <MapRow key={map.id} map={map} current={map.id === currentId} onPress={() => onSelect(map.id)} />
          ))}
          {onUseLocation && onAddPlace ? (
            <>
              <Pressable onPress={onUseLocation} accessibilityRole="button" style={[styles.row, { borderColor: theme.hairline }]}>
                <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Use my current location</Text>
              </Pressable>
              <View style={styles.addRow}>
                <TextInput
                  value={placeName}
                  onChangeText={setPlaceName}
                  onSubmitEditing={addPlace}
                  placeholder="Add a place, e.g. Glasgow"
                  placeholderTextColor={theme.muted}
                  returnKeyType="done"
                  maxLength={60}
                  accessibilityLabel="Add a place"
                  style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "PixelifySans_400Regular" }]}
                />
                <Pressable onPress={addPlace} accessibilityRole="button" style={[styles.add, { backgroundColor: theme.accent }]}>
                  <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Add</Text>
                </Pressable>
              </View>
            </>
          ) : null}
          <Text style={[styles.section, { color: theme.lilac, fontFamily: "PixelifySans_600SemiBold" }]}>Trips</Text>
          {trips.map((map) => (
            <MapRow key={map.id} map={map} current={map.id === currentId} onPress={() => onSelect(map.id)} />
          ))}
          <View style={styles.newRow}>
            {onNewMap ? (
              <Pressable onPress={onNewMap} style={[styles.newTrip, { backgroundColor: theme.accent, flex: 1 }]}>
                <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>+ New map</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onNewTrip} style={[styles.newTrip, { backgroundColor: theme.accent, flex: 1 }]}>
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>+ Plan a trip</Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    </AppModal>
  );
}

function MapRow({ map, current, onPress }: { map: ClientMap; current: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { borderColor: current ? theme.accent : theme.hairline, backgroundColor: theme.bg }]}
    >
      <StoredIcon value={map.coverEmoji} size={24} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{map.title}</Text>
        <Text style={{ color: theme.muted, fontSize: 13, fontFamily: "PixelifySans_400Regular" }}>
          {map.destination ?? map.kind}
        </Text>
      </View>
      {current ? <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>●</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, paddingTop: 16 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingBottom: 8 },
  title: { fontSize: 18 },
  list: { padding: 16, gap: 8, paddingBottom: 40 },
  section: { fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginTop: 8, marginBottom: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 2,
    borderRadius: 2,
    padding: 12,
  },
  addRow: { flexDirection: "row", gap: 8 },
  input: { flex: 1, borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10 },
  add: { borderRadius: 2, paddingHorizontal: 16, justifyContent: "center" },
  newRow: { flexDirection: "row", gap: 8, marginTop: 16 },
  newTrip: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
});