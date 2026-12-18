import type { PersonPin } from "@via-mx/shared/collab/model";
import type { PlaceRecord } from "@via-mx/shared/domain/types";
import { useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, type Region } from "react-native-maps";

import { PersonPinMarker } from "@/components/atlas/PersonPinMarker";
import { PlacePin } from "@/components/atlas/PlacePin";
import { useTheme } from "@/providers/ThemeProvider";

const FALLBACK_REGION: Region = {
  latitude: 55.9533,
  longitude: -3.1883,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

export function AtlasMap({
  places,
  peoplePins,
  centerLat,
  centerLng,
  selectedId,
  selectedPersonId,
  onSelect,
  onSelectPerson,
}: {
  places: PlaceRecord[];
  peoplePins?: PersonPin[];
  centerLat: number;
  centerLng: number;
  selectedId: string | null;
  selectedPersonId?: string | null;
  onSelect: (id: string) => void;
  onSelectPerson?: (userId: string) => void;
}) {
  const theme = useTheme();
  const initialRegion = useMemo<Region>(() => {
    if (places.length === 0) {
      return {
        ...FALLBACK_REGION,
        latitude: centerLat || FALLBACK_REGION.latitude,
        longitude: centerLng || FALLBACK_REGION.longitude,
      };
    }
    const lats = places.map((place) => place.lat);
    const lngs = places.map((place) => place.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const latitude = (minLat + maxLat) / 2;
    const longitude = (minLng + maxLng) / 2;
    const latitudeDelta = Math.max(0.02, (maxLat - minLat) * 1.4 || 0.08);
    const longitudeDelta = Math.max(0.02, (maxLng - minLng) * 1.4 || 0.08);
    return { latitude, longitude, latitudeDelta, longitudeDelta };
  }, [places, centerLat, centerLng]);

  return (
    <View style={[styles.wrap, { backgroundColor: theme.map }]}>
      <MapView
        style={StyleSheet.absoluteFill}
        provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
        initialRegion={initialRegion}
        mapType="standard"
      >
        {places.map((place) => (
          <Marker
            key={place.id}
            coordinate={{ latitude: place.lat, longitude: place.lng }}
            onPress={() => onSelect(place.id)}
            tracksViewChanges={selectedId === place.id}
          >
            <PlacePin place={place} selected={selectedId === place.id} />
          </Marker>
        ))}
        {(peoplePins ?? []).map((pin) => (
          <Marker
            key={`person-${pin.userId}`}
            coordinate={{ latitude: pin.lat, longitude: pin.lng }}
            onPress={() => onSelectPerson?.(pin.userId)}
            tracksViewChanges={selectedPersonId === pin.userId}
            zIndex={900}
          >
            <PersonPinMarker pin={pin} selected={selectedPersonId === pin.userId} />
          </Marker>
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 220,
  },
});