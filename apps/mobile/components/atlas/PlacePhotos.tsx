import type { PlacePhotoRef, PlaceRecord } from "@via-mx/shared/domain/types";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";

import { fetchPlacePhotos, placePhotoUrl } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

export function PlacePhotos({ place }: { place: PlaceRecord }) {
  const theme = useTheme();
  const [placeId, setPlaceId] = useState(place.id);
  const [fetched, setFetched] = useState<PlacePhotoRef[] | null>(null);
  const [loading, setLoading] = useState(false);

  if (place.id !== placeId) {
    setPlaceId(place.id);
    setFetched(null);
    setLoading(false);
  }

  const cached = Array.isArray(place.photoRefs) ? place.photoRefs : null;
  const photos = cached ?? fetched;

  useEffect(() => {
    if (Array.isArray(place.photoRefs)) return;
    let cancel = false;
    const kickoff = setTimeout(() => {
      if (!cancel) setLoading(true);
    }, 0);
    void fetchPlacePhotos(place.id)
      .then((result) => {
        if (cancel) return;
        const next = (result.photos ?? []).slice(0, 2).map((photo) => ({
          name: photo.name,
          attributions: (photo.attributions ?? photo.authorAttributions ?? []).map((author) => ({
            displayName: author.displayName ?? "",
            uri: null,
            photoUri: null,
          })),
        }));
        setFetched(next);
      })
      .catch(() => {
        if (!cancel) setFetched([]);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
      clearTimeout(kickoff);
    };
  }, [place.id, place.photoRefs]);

  if (loading && !photos) {
    return (
      <View style={[styles.placeholder, { backgroundColor: theme.map, borderColor: theme.hairline }]}>
        <ActivityIndicator color={theme.brand} />
      </View>
    );
  }

  const shown = (photos ?? []).slice(0, 2);
  if (shown.length === 0) return null;

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {shown.map((photo) => (
        <View key={photo.name} style={styles.slide}>
          <Image source={{ uri: placePhotoUrl(photo.name) }} style={styles.image} accessibilityLabel="Place photo" />
          {photo.attributions[0]?.displayName ? (
            <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 11, marginTop: 4 }} numberOfLines={1}>
              Photo: {photo.attributions[0].displayName}
            </Text>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    height: 140,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { gap: 8 },
  slide: { width: 200 },
  image: { width: 200, height: 140, borderRadius: 12 },
});