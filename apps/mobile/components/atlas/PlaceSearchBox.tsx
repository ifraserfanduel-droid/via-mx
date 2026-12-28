import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { autocompletePlaces } from "@/lib/google/places";
import { DictationInput } from "@/components/ui/DictationInput";
import { useTheme } from "@/providers/ThemeProvider";

export function PlaceSearchBox({
  center,
  onChoose,
}: {
  center: { lat: number; lng: number };
  onChoose: (placeId: string) => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Awaited<ReturnType<typeof autocompletePlaces>>>([]);
  const [error, setError] = useState<string | null>(null);

  const trimmed = query.trim();
  const visibleHits = trimmed.length < 2 ? [] : hits;

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return;
    let cancel = false;
    const timer = setTimeout(() => {
      void autocompletePlaces({ input: text, lat: center.lat || undefined, lng: center.lng || undefined })
        .then((rows) => {
          if (cancel) return;
          setError(null);
          setHits(rows);
        })
        .catch((err: unknown) => {
          if (cancel) return;
          setError(err instanceof Error ? err.message : "Search failed");
          setHits([]);
        });
    }, 250);
    return () => {
      cancel = true;
      clearTimeout(timer);
    };
  }, [query, center.lat, center.lng]);

  return (
    <View style={styles.wrap}>
      <DictationInput
        search
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          if (text.trim().length < 2) {
            setHits([]);
            setError(null);
          }
        }}
        placeholder="Search places"
        placeholderTextColor={theme.muted}
        accessibilityLabel="Search places"
        style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "System" }]}
      />
      {error ? <Text style={{ color: theme.accent, fontSize: 13, marginTop: 4 }}>{error}</Text> : null}
      {visibleHits.length > 0 ? (
        <View style={[styles.menu, { borderColor: theme.hairline, backgroundColor: theme.bg }]}>
          {visibleHits.map((hit) => (
            <Pressable
              key={hit.placeId}
              onPress={() => {
                setHits([]);
                setQuery(hit.label);
                onChoose(hit.placeId);
              }}
              style={styles.hit}
              accessibilityRole="button"
            >
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>{hit.label}</Text>
              {hit.detail ? (
                <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 12 }}>{hit.detail}</Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingTop: 12, zIndex: 10 },
  input: {
    height: 48,
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  menu: {
    marginTop: 4,
    borderWidth: 2,
    borderRadius: 2,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 0,
    shadowOffset: { width: 2, height: 2 },
    elevation: 0,
  },
  hit: { paddingHorizontal: 12, paddingVertical: 10, minHeight: 48, justifyContent: "center" },
});