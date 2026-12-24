import { presentSlices } from "@via-mx/shared/icons/present";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { pinProps } from "@via-mx/shared/places/pin-view";
import type { PersonPin } from "@via-mx/shared/collab/model";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import { mapStyleForPalette } from "@via-mx/shared/maps/style";
import { Component, forwardRef, useImperativeHandle, type ErrorInfo, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as Location from "expo-location";
import { Alert, Linking, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE, type MapPressEvent, type Region } from "react-native-maps";

import { PersonPinMarker } from "@/components/atlas/PersonPinMarker";
import { ClusterBubble, PlacePin } from "@/components/atlas/PlacePin";
import { fanPosition, groupPins, regionToSplit } from "@/lib/map/group-pins";
import { tripStopNumbers } from "@/lib/maps/trip-stops";
import { useNewPlaces } from "@/lib/maps/use-new-places";
import { googleMapsApiKey } from "@/lib/env";

const CITY_DELTA = 0.12;
const cityRegion = ({ lat, lng }: { lat: number; lng: number }): Region => ({
  latitude: lat,
  longitude: lng,
  latitudeDelta: CITY_DELTA,
  longitudeDelta: CITY_DELTA,
});

export type AtlasMapHandle = {
  fitAll: () => void;
  focusOn: (lat: number, lng: number) => void;
  locateUser: () => void;
};
import { useTheme, useUiTheme } from "@/providers/ThemeProvider";

const FALLBACK_REGION: Region = {
  latitude: 55.9533,
  longitude: -3.1883,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

class MapErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; onError?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError?.();
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

function MapUnavailable({ message }: { message: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.wrap, styles.fallback, { backgroundColor: theme.map }]} accessibilityRole="text">
      <Text style={[styles.fallbackTitle, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Map unavailable</Text>
      <Text style={[styles.fallbackBody, { color: theme.muted, fontFamily: "PixelifySans_400Regular" }]}>{message}</Text>
    </View>
  );
}

function regionForPlaces(places: PlaceRecord[], centerLat: number, centerLng: number): Region {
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
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta: Math.max(0.02, (maxLat - minLat) * 1.4 || 0.08),
    longitudeDelta: Math.max(0.02, (maxLng - minLng) * 1.4 || 0.08),
  };
}

export const AtlasMap = forwardRef(function AtlasMap({
  places,
  allPlaces,
  lists,
  mapMeta,
  peoplePins,
  centerLat,
  centerLng,
  selectedId,
  selectedPersonId,
  startAt = null,
  onSelect,
  onSelectPerson,
  onMapPress,
  onLongPress,
  onPoiPress,
  draftPin,
  tripDays,
  tripStops,
  interactionEnabled = true,
}: {
  places: PlaceRecord[];
  allPlaces?: PlaceRecord[];
  lists?: ListRecord[];
  mapMeta?: { countryCode?: string | null; centerLat?: number | null; centerLng?: number | null };
  peoplePins?: PersonPin[];
  centerLat: number;
  centerLng: number;
  selectedId: string | null;
  selectedPersonId?: string | null;
  /** Opens on this point instead of showing every pin. */
  startAt?: { lat: number; lng: number } | null;
  onSelect: (id: string) => void;
  onSelectPerson?: (userId: string) => void;
  onMapPress?: (coordinate: { latitude: number; longitude: number }) => void;
  onLongPress?: (coordinate: { latitude: number; longitude: number }) => void;
  onPoiPress?: (placeId: string, coordinate: { latitude: number; longitude: number }) => void;
  draftPin?: { latitude: number; longitude: number } | null;
  /** The itinerary, so that its stops are numbered and highlighted. */
  tripDays?: readonly { id: string; dayNumber: number }[];
  tripStops?: readonly { dayId: string; placeId: string; sortOrder: number }[];
  /** False while a finger is on the map key, so that touch cannot pan or select the map. */
  interactionEnabled?: boolean;
}, ref) {
  const theme = useTheme();
  const { palette } = useUiTheme();
  const mapRef = useRef<MapView>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [region, setRegion] = useState<Region>(() =>
    startAt ? cityRegion(startAt) : regionForPlaces(places, centerLat, centerLng),
  );
  const window = useWindowDimensions();
  const [mapSize, setMapSize] = useState({ width: window.width, height: window.height });
  const [trackPins, setTrackPins] = useState(true);
  const [expandedCluster, setExpandedCluster] = useState<string | null>(null);
  const mapsKeyConfigured = Boolean(googleMapsApiKey());
  const canMountMap = Platform.OS !== "android" || mapsKeyConfigured;
  // Apple Maps cannot be recoloured, so iOS uses Google Maps whenever a key is configured.
  const useGoogleMaps = Platform.OS === "android" || mapsKeyConfigured;
  const customMapStyle = useMemo(() => mapStyleForPalette(palette), [palette]);

  const emojiContext = useMemo(() => (mapMeta ? mapEmojiContext(mapMeta) : { countryCode: null as string | null }), [mapMeta]);
  const listById = useMemo(() => new Map((lists ?? []).map((list) => [list.id, list])), [lists]);

  // Android draws markers as snapshots, so a theme change has to switch tracking back on to redraw them.
  const [trackedPalette, setTrackedPalette] = useState(palette);
  if (trackedPalette !== palette) {
    setTrackedPalette(palette);
    setTrackPins(true);
  }

  // A new mark has to be redrawn into the marker image, the same as a palette change.
  const newIds = useNewPlaces(places, selectedId);
  const stopNumbers = useMemo(() => tripStopNumbers(tripDays ?? [], tripStops ?? []), [tripDays, tripStops]);
  const newKey = JSON.stringify([[...newIds].sort(), [...stopNumbers]]);
  const [trackedNewKey, setTrackedNewKey] = useState(newKey);
  if (trackedNewKey !== newKey) {
    setTrackedNewKey(newKey);
    setTrackPins(true);
  }

  const focusOn = useCallback(
    (lat: number, lng: number) => {
      mapRef.current?.animateToRegion(
        { latitude: lat, longitude: lng, latitudeDelta: region.latitudeDelta * 0.65, longitudeDelta: region.longitudeDelta * 0.65 },
        350,
      );
    },
    [region.latitudeDelta, region.longitudeDelta],
  );

  useEffect(() => {
    if (startAt) mapRef.current?.animateToRegion(cityRegion(startAt), 400);
  }, [startAt]);

  const [showsUser, setShowsUser] = useState(false);
  useEffect(() => {
    void Location.getForegroundPermissionsAsync()
      .then((permission) => setShowsUser(permission.granted))
      .catch(() => undefined);
  }, []);

  // Trip stops never fold into a cluster, so the whole route stays readable.
  const stick = useMemo(
    () => new Set([...stopNumbers.keys(), ...(selectedId ? [selectedId] : [])]),
    [selectedId, stopNumbers],
  );
  const clusters = useMemo(
    () => groupPins(places, region, mapSize, stick),
    [places, region, mapSize, stick],
  );

  // A group that has just formed or split is a new marker, so it needs drawing before tracking stops.
  const groupKey = clusters.map((cluster) => cluster.id).join("|");
  const [trackedGroupKey, setTrackedGroupKey] = useState(groupKey);
  if (trackedGroupKey !== groupKey) {
    setTrackedGroupKey(groupKey);
    setTrackPins(true);
  }
  useEffect(() => {
    const timer = setTimeout(() => setTrackPins(false), 1200);
    return () => clearTimeout(timer);
  }, [places, palette, newKey, groupKey]);

  function openGroup(id: string, members: PlaceRecord[]) {
    const closer = regionToSplit(members, region);
    if (closer) mapRef.current?.animateToRegion(closer, 350);
    else setExpandedCluster(id);
  }

  const fitAll = useCallback(() => {
    const source = allPlaces ?? places;
  const next = regionForPlaces(source, centerLat, centerLng);
    setRegion(next);
    mapRef.current?.animateToRegion(next, 400);
    setExpandedCluster(null);
  }, [allPlaces, places, centerLat, centerLng]);

  const recenterUser = useCallback(async () => {
    const goTo = ({ coords }: Location.LocationObject) =>
      mapRef.current?.animateToRegion(
        { latitude: coords.latitude, longitude: coords.longitude, latitudeDelta: 0.03, longitudeDelta: 0.03 },
        400,
      );
    let moved = false;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      setShowsUser(permission.granted);
      if (!permission.granted) {
        Alert.alert("Location is off", "Allow location for Via-MX in your phone's settings to see where you are.", [
          { text: "Not now", style: "cancel" },
          { text: "Open settings", onPress: () => void Linking.openSettings() },
        ]);
        return;
      }
      // A recent position moves the map straight away while a fresh one is found.
      const recent = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
      if (recent) {
        goTo(recent);
        moved = true;
      }
      // Android's accuracy prompt is only worth showing when there is no position at all.
      goTo(
        await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced, mayShowUserSettingsDialog: !moved }),
      );
    } catch {
      if (!moved) Alert.alert("Couldn't find you", "Check that location is turned on for your phone, then try again.");
    }
  }, []);

  useImperativeHandle(ref, () => ({ fitAll, focusOn, locateUser: () => void recenterUser() }), [fitAll, focusOn, recenterUser]);

  const fallback = (
    <MapUnavailable
      message={
        Platform.OS === "android" && !mapsKeyConfigured
          ? "Add EXPO_PUBLIC_GOOGLE_MAPS_API_KEY to enable Google Maps on Android. Lists and planning still work below."
          : "The map failed to load. Lists and planning still work below."
      }
    />
  );

  if (!canMountMap || mapFailed) {
    return fallback;
  }

  return (
    <View
      style={[styles.wrap, { backgroundColor: theme.map }]}
      onLayout={({ nativeEvent: { layout } }) => {
        if (layout.width > 0 && layout.height > 0) setMapSize({ width: layout.width, height: layout.height });
      }}
    >
      <MapErrorBoundary fallback={fallback} onError={() => setMapFailed(true)}>
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFill}
          pointerEvents={interactionEnabled ? "auto" : "none"}
          scrollEnabled={interactionEnabled}
          zoomEnabled={interactionEnabled}
          rotateEnabled={interactionEnabled}
          pitchEnabled={interactionEnabled}
          provider={useGoogleMaps ? PROVIDER_GOOGLE : undefined}
          customMapStyle={useGoogleMaps ? customMapStyle : undefined}
          initialRegion={region}
          showsUserLocation={showsUser}
          showsMyLocationButton={false}
          onRegionChangeComplete={setRegion}
          onPress={(event: MapPressEvent) => {
            if (event.nativeEvent.action !== "marker-press") {
              setExpandedCluster(null);
              onMapPress?.(event.nativeEvent.coordinate);
            }
          }}
          onLongPress={(event) => {
            onLongPress?.(event.nativeEvent.coordinate);
          }}
          onPoiClick={(event) => {
            const placeId = event.nativeEvent.placeId;
            if (placeId) onPoiPress?.(placeId, event.nativeEvent.coordinate);
          }}
        >
          {clusters.map((cluster) => {
            if (cluster.members.length === 1) {
              const place = cluster.members[0]!;
              const list = listById.get(place.listId) ?? null;
              const focused = selectedId === place.id;
              return (
                <Marker
                  key={place.id}
                  coordinate={{ latitude: place.lat, longitude: place.lng }}
                  onPress={() => onSelect(place.id)}
                  tracksViewChanges={trackPins || focused}
                  zIndex={focused ? 500 : 1}
                >
                  <PlacePin
                    place={place}
                    list={list}
                    mapContext={emojiContext}
                    selected={focused}
                    isNew={newIds.has(place.id)}
                    tripStop={stopNumbers.get(place.id)}
                    visited={place.visited}
                    label={focused ? place.name : null}
                    size={44}
                  />
                </Marker>
              );
            }
            const clusterKey = cluster.id;
            const fanned = expandedCluster === clusterKey;
            if (!fanned) {
              const icons = new Set(
                cluster.members.map((member) => {
                  const { slices } = pinProps(member, listById.get(member.listId) ?? null, emojiContext.countryCode);
                  return presentSlices(slices)[0]?.key ?? member.icon;
                }),
              );
              const icon = icons.size === 1 ? [...icons][0] : null;
              return (
                <Marker
                  key={clusterKey}
                  coordinate={{ latitude: cluster.lat, longitude: cluster.lng }}
                  onPress={() => openGroup(clusterKey, cluster.members)}
                  tracksViewChanges={trackPins}
                  zIndex={50}
                >
                  <ClusterBubble
                    count={cluster.members.length}
                    icon={icon}
                    isNew={cluster.members.some((member) => newIds.has(member.id))}
                  />
                </Marker>
              );
            }
            return cluster.members.map((place, index) => {
              return (
                <Marker
                  key={place.id}
                  coordinate={fanPosition(cluster, index, cluster.members.length, region, mapSize)}
                  onPress={() => {
                    setExpandedCluster(null);
                    onSelect(place.id);
                  }}
                  tracksViewChanges={trackPins || selectedId === place.id}
                  zIndex={300}
                >
                  <PlacePin
                    place={place}
                    list={listById.get(place.listId) ?? null}
                    mapContext={emojiContext}
                    selected={selectedId === place.id}
                    isNew={newIds.has(place.id)}
                    tripStop={stopNumbers.get(place.id)}
                    visited={place.visited}
                    size={40}
                  />
                </Marker>
              );
            });
          })}
          {draftPin ? (
            <Marker coordinate={draftPin} pinColor="#E54877" zIndex={400} />
          ) : null}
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
      </MapErrorBoundary>
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { flex: 1, minHeight: 220 },
  fallback: { alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 8 },
  fallbackTitle: { fontSize: 16 },
  fallbackBody: { fontSize: 14, lineHeight: 20, textAlign: "center" },
});