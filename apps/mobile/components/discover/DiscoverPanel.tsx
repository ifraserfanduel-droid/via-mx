import type { DiscoverMap } from "@via-mx/shared/domain/types";
import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { blockMapOwner, blockedUserIds, confirmBlock, promptReport, unblockEveryone } from "@/lib/moderation/moderation";
import { discoverPublicMaps } from "@/lib/profile/discover";
import { useTheme } from "@/providers/ThemeProvider";

export function DiscoverPanel({
  homeCity,
  onOpenMap,
}: {
  homeCity: string | null;
  onOpenMap?: (mapId: string) => void;
}) {
  const theme = useTheme();
  const router = useRouter();
  const [allCities, setAllCities] = useState(!homeCity);
  const [city, setCity] = useState(homeCity ?? "");
  const [maps, setMaps] = useState<DiscoverMap[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [hasBlocks, setHasBlocks] = useState(false);

  useEffect(() => {
    let cancel = false;
    void blockedUserIds().then((ids) => {
      if (!cancel) setHasBlocks(ids.size > 0);
    });
    return () => {
      cancel = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    let cancel = false;
    void discoverPublicMaps(allCities ? null : city || null).then(
      (rows) => {
        if (cancel) return;
        setPending(false);
        setError(null);
        // Your own are managed on the city or trip they came from.
        setMaps(rows.filter((map) => !map.isMine));
      },
      (reason) => {
        if (cancel) return;
        setPending(false);
        setError(reason instanceof Error ? reason.message : "Could not load public maps.");
        setMaps([]);
      },
    );
    return () => {
      cancel = true;
    };
  }, [allCities, city, reloadKey]);

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.filters}>
        <TextInput
          value={city}
          onChangeText={(value) => {
            setPending(true);
            setCity(value);
          }}
          editable={!allCities}
          placeholder="City"
          placeholderTextColor={theme.muted}
          accessibilityLabel="City"
          style={[styles.input, { borderColor: theme.hairline, color: theme.text, opacity: allCities ? 0.5 : 1 }]}
        />
        <Pressable
          onPress={() => {
            setPending(true);
            setAllCities((value) => !value);
          }}
          style={[styles.toggle, { backgroundColor: allCities ? theme.accent : theme.map }]}
        >
          <Text style={{ color: allCities ? theme.accentInk : theme.text, fontFamily: "System", fontSize: 13 }}>
            {allCities ? "All cities" : "This city"}
          </Text>
        </Pressable>
      </View>
      <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 14, marginBottom: 12 }}>
        Public maps from travelers.
      </Text>
      {error ? <Text style={{ color: theme.rose, marginBottom: 8 }}>{error}</Text> : null}
      {pending ? <ActivityIndicator color={theme.accent} /> : null}
      {!pending && maps.length === 0 && !error ? (
        <Text style={{ color: theme.muted, fontFamily: "System" }}>No public maps for this city yet.</Text>
      ) : null}
      {maps.map((map) => (
        <View key={map.id} style={[styles.card, { backgroundColor: theme.map }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <StoredIcon value={map.coverEmoji} size={20} />
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 16, flex: 1 }}>{map.title}</Text>
          </View>
          <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 13, marginTop: 4 }}>
            {map.destination || "Anywhere"} · {map.creatorName} · {map.placeCount} places
          </Text>
          <View style={{ flexDirection: "row", gap: 16, marginTop: 10 }}>
            {onOpenMap ? (
              <Pressable onPress={() => onOpenMap(map.id)} accessibilityRole="button">
                <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", borderBottomWidth: 2, borderBottomColor: theme.accent }}>
                  Open map
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.push(`/m/${map.slug}`)} accessibilityRole="link">
              <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 14, textDecorationLine: "underline" }}>
                Public page
              </Text>
            </Pressable>
            <Pressable onPress={() => promptReport(map.isVersion ? { shareId: map.id } : { mapId: map.id }, "this map")} accessibilityRole="button">
              <Text style={[styles.quiet, { color: theme.muted }]}>Report</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                confirmBlock(`You will no longer see maps by ${map.creatorName} in Discover.`, async () => {
                  await blockMapOwner(map.id);
                  setReloadKey((key) => key + 1);
                })
              }
              accessibilityRole="button"
            >
              <Text style={[styles.quiet, { color: theme.muted }]}>Block</Text>
            </Pressable>
          </View>
        </View>
      ))}
      {hasBlocks ? (
        <Pressable
          onPress={() => void unblockEveryone().then(() => setReloadKey((key) => key + 1))}
          accessibilityRole="button"
        >
          <Text style={[styles.quiet, { color: theme.muted }]}>Unblock everyone</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  quiet: { fontFamily: "System", fontSize: 14, textDecorationLine: "underline" },
  filters: { flexDirection: "row", gap: 8, marginBottom: 12, alignItems: "center" },
  input: {
    flex: 1,
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: "System",
    fontSize: 16,
  },
  toggle: { borderRadius: 2, paddingHorizontal: 14, paddingVertical: 10 },
  card: { borderRadius: 2, padding: 12, marginBottom: 10 },
});