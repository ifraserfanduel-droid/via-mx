import type { ClientMap, TripBrief } from "@via-mx/shared/domain/types";
import { googleDirectionsUrl, type TravelMode } from "@via-mx/shared/maps/route";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { useTheme } from "@/providers/ThemeProvider";

function routeStops(brief: TripBrief): { name: string; lat: number; lng: number }[] {
  const stops: { name: string; lat: number; lng: number }[] = [];
  if (brief.arrival?.lat != null && brief.arrival.lng != null && brief.arrival.place) {
    stops.push({ name: brief.arrival.place, lat: brief.arrival.lat, lng: brief.arrival.lng });
  }
  for (const stop of brief.stops ?? []) {
    if (stop.lat != null && stop.lng != null && stop.name) {
      stops.push({ name: stop.name, lat: stop.lat, lng: stop.lng });
    }
  }
  if (brief.departure?.lat != null && brief.departure.lng != null && brief.departure.place) {
    stops.push({ name: brief.departure.place, lat: brief.departure.lat, lng: brief.departure.lng });
  }
  return stops;
}

export function RouteBar({ map, travelMode = "driving" }: { map: ClientMap; travelMode?: TravelMode }) {
  const theme = useTheme();
  const stops = routeStops(map.tripBrief);
  if (map.kind !== "trip" || stops.length === 0) return null;

  async function openDirections() {
    try {
      const { url } = googleDirectionsUrl(stops, travelMode);
      await openAiInAppBrowser(url);
    } catch {
      await Linking.openURL(`https://www.google.com/maps`);
    }
  }

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {stops.map((stop, index) => (
          <View key={`${stop.name}-${index}`} style={[styles.pill, { backgroundColor: theme.map, borderColor: theme.hairline }]}>
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 13 }} numberOfLines={1}>
              {stop.name}
            </Text>
          </View>
        ))}
        <Pressable onPress={() => void openDirections()} style={[styles.pill, { backgroundColor: theme.accent }]}>
          <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold", fontSize: 13 }}>Directions</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16, paddingBottom: 6 },
  row: { gap: 8, alignItems: "center" },
  pill: { borderRadius: 2, borderWidth: 2, paddingHorizontal: 12, paddingVertical: 8, maxWidth: 160 },
});