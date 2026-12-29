import type { PlacePhotoRef, PlaceRecord } from "@via-mx/shared/domain/types";
import { type ComponentRef, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
// The plain ScrollView loses sideways swipes to the bottom sheet on Android.
import { ScrollView } from "react-native-gesture-handler";

import { PhotoViewer } from "@/components/atlas/PhotoViewer";
import { photoPageAt } from "@/lib/atlas/photo-page";
import { fetchPlacePhotos, placePhotoUrl } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const GAP = 8;
/** How much of the next photo shows, so it is clear there are more. */
const PEEK = 28;

export function PlacePhotos({ place }: { place: PlaceRecord }) {
  const theme = useTheme();
  const [placeId, setPlaceId] = useState(place.id);
  const [fetched, setFetched] = useState<PlacePhotoRef[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string[]>([]);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);

  if (place.id !== placeId) {
    setPlaceId(place.id);
    setFetched(null);
    setLoading(false);
    setFailed([]);
    setIndex(0);
    setViewerOpen(false);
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
        const next = (result.photos ?? []).slice(0, 5).map((photo) => ({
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
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  const shown = (photos ?? []).slice(0, 5).filter((photo) => !failed.includes(photo.name));
  if (shown.length === 0) return null;

  const slideWidth = shown.length > 1 ? width - PEEK - GAP : width;
  const current = Math.min(index, shown.length - 1);
  const credit = shown[current].attributions[0]?.displayName;

  function closeViewer(stoppedOn: number) {
    setViewerOpen(false);
    setIndex(stoppedOn);
    strip.current?.scrollTo({ x: stoppedOn * (slideWidth + GAP), animated: false });
  }

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <ScrollView
          ref={strip}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={slideWidth + GAP}
          decelerationRate="fast"
          disableIntervalMomentum
          scrollEventThrottle={32}
          onScroll={(event) => setIndex(photoPageAt(event.nativeEvent.contentOffset.x, slideWidth + GAP, shown.length))}
          contentContainerStyle={styles.row}
        >
          {shown.map((photo, position) => (
            <Pressable
              key={photo.name}
              onPress={() => {
                setIndex(position);
                setViewerOpen(true);
              }}
              accessibilityRole="imagebutton"
              accessibilityLabel={`Photo ${position + 1} of ${shown.length}. Opens full screen`}
            >
              <Image
                source={{ uri: placePhotoUrl(photo.name) }}
                style={[styles.image, { width: slideWidth, backgroundColor: theme.map }]}
                onError={() => setFailed((names) => [...names, photo.name])}
              />
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.image} />
      )}
      <View style={styles.caption}>
        <Text style={[styles.captionText, { color: theme.muted, flex: 1 }]} numberOfLines={1}>
          {credit ? `Photo: ${credit}` : ""}
        </Text>
        {shown.length > 1 ? (
          <Text style={[styles.captionText, { color: theme.text }]}>{`${current + 1} / ${shown.length}`}</Text>
        ) : null}
      </View>
      {viewerOpen ? <PhotoViewer photos={shown} startIndex={current} placeName={place.name} onClose={closeViewer} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    height: 220,
    borderRadius: 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  row: { gap: GAP },
  image: { height: 220, borderRadius: 2 },
  caption: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 6 },
  captionText: { fontFamily: "System", fontSize: 12 },
});
