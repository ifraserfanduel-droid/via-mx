import type { MapShare } from "@via-mx/shared/domain/shares";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { listShares, saveShare } from "@/lib/atlas/shares";
import { useTheme } from "@/providers/ThemeProvider";

/** The versions shared from one map, each with its own off switch. Hidden until there is one. */
export function MyShares({ mapId, mapTitle, onEdit }: { mapId: string; mapTitle: string; onEdit: (share: MapShare) => void }) {
  const theme = useTheme();
  const [shares, setShares] = useState<MapShare[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    void listShares(mapId).then(
      (rows) => {
        if (!cancel) setShares(rows);
      },
      () => {
        if (!cancel) setError("Could not load your shared versions.");
      },
    );
    return () => {
      cancel = true;
    };
  }, [mapId]);

  async function flip(share: MapShare) {
    setBusyId(share.id);
    setError(null);
    try {
      const next = await saveShare({ ...share, isPublic: !share.isPublic });
      setShares((current) => current.map((item) => (item.id === next.id ? next : item)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not change this.");
    } finally {
      setBusyId(null);
    }
  }

  if (shares.length === 0 && !error) return null;

  const label = { color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 } as const;
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" style={label}>
        Shared from {mapTitle}
      </Text>
      {error ? <Text style={{ color: theme.rose, fontSize: 13 }}>{error}</Text> : null}
      {shares.map((share) => (
        <View key={share.id} style={[styles.row, styles.card, { backgroundColor: theme.map }]}>
          <Pressable onPress={() => onEdit(share)} accessibilityRole="button" accessibilityLabel={`Edit ${share.title}`} style={{ flex: 1, minHeight: 44, justifyContent: "center" }}>
            <Text style={label}>{share.title}</Text>
            <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 13 }}>
              {share.placeIds.length === 1 ? "1 place" : `${share.placeIds.length} places`}
              {share.isPublic ? (share.inDiscover ? " · in Discover" : " · link only") : " · off"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void flip(share)}
            disabled={busyId === share.id}
            accessibilityRole="switch"
            accessibilityState={{ checked: share.isPublic }}
            accessibilityLabel={`Share ${share.title}`}
            style={[styles.switch, { borderColor: share.isPublic ? theme.accent : theme.hairline, backgroundColor: share.isPublic ? theme.accent : "transparent", opacity: busyId === share.id ? 0.5 : 1 }]}
          >
            <Text style={{ color: share.isPublic ? theme.accentInk : theme.muted, fontFamily: "PixelifySans_600SemiBold" }}>{share.isPublic ? "On" : "Off"}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8, marginTop: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  card: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  switch: { minWidth: 52, height: 44, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
});
