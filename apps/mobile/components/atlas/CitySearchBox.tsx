import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";

import { cityCentre, searchCities, type PlaceSuggestion } from "@/lib/google/places";
import type { CityChoice } from "@/lib/maps/city-choice";
import { useTheme } from "@/providers/ThemeProvider";

const TYPING_PAUSE_MS = 300;

/** Type a name, then pick the right one: many towns share a name. */
export function CitySearchBox({
  label,
  onChoose,
  onFocus,
  onResults,
}: {
  label: string;
  onChoose: (city: CityChoice) => void;
  onFocus?: TextInputProps["onFocus"];
  /** Called when choices appear, so the screen can make room for them. */
  onResults?: () => void;
}) {
  const theme = useTheme();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; cities: PlaceSuggestion[] } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const text = query.trim();
  const cities = text.length >= 2 ? (found?.cities ?? []) : [];

  useEffect(() => {
    if (text.length < 2) return;
    let stale = false;
    const timer = setTimeout(() => {
      searchCities(text)
        .then((rows) => {
          if (stale) return;
          setError(null);
          setFound({ query: text, cities: rows });
          if (rows.length > 0) onResults?.();
        })
        .catch((reason: unknown) => {
          if (stale) return;
          setFound(null);
          setError(reason instanceof Error ? reason.message : "Search failed. Try again.");
        });
    }, TYPING_PAUSE_MS);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [text, onResults]);

  async function choose(city: PlaceSuggestion) {
    setOpening(city.placeId);
    setError(null);
    try {
      const centre = await cityCentre(city.placeId);
      if (!centre) {
        setError("Couldn't open that city. Try again.");
        return;
      }
      setQuery("");
      setFound(null);
      onChoose({ ...centre, name: city.label, region: city.detail });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't open that city. Try again.");
    } finally {
      setOpening(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <TextInput
        value={query}
        onChangeText={(next) => {
          setQuery(next);
          setError(null);
        }}
        onFocus={onFocus}
        placeholder={label}
        placeholderTextColor={theme.muted}
        accessibilityLabel={label}
        autoCorrect={false}
        returnKeyType="search"
        maxLength={80}
        style={[styles.input, { color: theme.text, borderColor: theme.hairline }]}
      />
      {error ? <Text style={[styles.note, { color: theme.accent }]}>{error}</Text> : null}
      {!error && text.length >= 2 && found?.query === text && cities.length === 0 ? (
        <Text style={[styles.note, { color: theme.muted }]}>No towns or cities found. Check the spelling.</Text>
      ) : null}
      {cities.map((city) => (
        <Pressable
          key={city.placeId}
          onPress={() => void choose(city)}
          disabled={opening !== null}
          accessibilityRole="button"
          accessibilityLabel={[city.label, city.detail].filter(Boolean).join(", ")}
          style={[styles.city, { borderColor: theme.hairline, backgroundColor: theme.surface }]}
        >
          <View style={styles.names}>
            <Text style={[styles.name, { color: theme.text }]}>{city.label}</Text>
            {city.detail ? <Text style={[styles.region, { color: theme.muted }]}>{city.detail}</Text> : null}
          </View>
          {opening === city.placeId ? <ActivityIndicator color={theme.accent} /> : null}
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  input: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, minHeight: 48, fontSize: 16, fontFamily: "System" },
  note: { fontSize: 14, fontFamily: "System" },
  city: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 2,
    borderRadius: 2,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 52,
  },
  names: { flex: 1 },
  name: { fontSize: 16, fontFamily: "PixelifySans_600SemiBold" },
  region: { fontSize: 14, fontFamily: "System", marginTop: 2 },
});
