import { useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, View } from "react-native";

import { fetchPlacePhotos, placePhotoUrl } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

export function PlacePhotos({ googlePlaceId }: { googlePlaceId: string | null }) {
  const theme = useTheme();
  const [photos, setPhotos] = useState<{ name: string; author?: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!googlePlaceId || googlePlaceId.startsWith("geo:") || googlePlaceId.startsWith("demo:")) {
      const timer = setTimeout(() => {
        setPhotos([]);
        setLoading(false);
        setError(null);
      }, 0);
      return () => clearTimeout(timer);
    }
    let cancel = false;
    const kickoff = setTimeout(() => {
      setLoading(true);
      setError(null);
    }, 0);
    void fetchPlacePhotos(googlePlaceId)
      .then((result) => {
        if (cancel) return;
        setPhotos(
          (result.photos ?? []).slice(0, 8).map((photo) => ({
            name: photo.name,
            author: photo.authorAttributions?.[0]?.displayName,
          })),
        );
      })
      .catch((reason) => {
        if (cancel) return;
        setError(reason instanceof Error ? reason.message : "Photos unavailable");
        setPhotos([]);
      })
      .finally(() => {
        if (!cancel) setLoading(false);
      });
    return () => {
      cancel = true;
      clearTimeout(kickoff);
    };
  }, [googlePlaceId]);

  if (!googlePlaceId || googlePlaceId.startsWith("geo:")) {
    return (
      <View style={[styles.placeholder, { backgroundColor: theme.map, borderColor: theme.hairline }]}>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>No photos</Text>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.placeholder, { backgroundColor: theme.map, borderColor: theme.hairline }]}>
        <ActivityIndicator color={theme.brand} />
      </View>
    );
  }

  if (error || photos.length === 0) {
    return (
      <View style={[styles.placeholder, { backgroundColor: theme.map, borderColor: theme.hairline }]}>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>{error ?? "Photos"}</Text>
      </View>
    );
  }

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {photos.map((photo) => (
        <View key={photo.name} style={styles.slide}>
          <Image source={{ uri: placePhotoUrl(photo.name) }} style={styles.image} accessibilityLabel={photo.author ?? "Place photo"} />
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
  slide: { width: 200, height: 140, borderRadius: 12, overflow: "hidden" },
  image: { width: "100%", height: "100%" },
});