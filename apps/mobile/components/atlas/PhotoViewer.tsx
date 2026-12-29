import type { PlacePhotoRef } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppModal } from "@/components/ui/AppModal";
import { photoPageAt } from "@/lib/atlas/photo-page";
import { placePhotoUrl } from "@/lib/web-api";

/** Full-screen photos of one place. Closing reports the photo the person stopped on. */
export function PhotoViewer({
  photos,
  startIndex,
  placeName,
  onClose,
}: {
  photos: PlacePhotoRef[];
  startIndex: number;
  placeName: string;
  onClose: (index: number) => void;
}) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(startIndex);
  const credit = photos[index]?.attributions.map((author) => author.displayName).join(", ");

  return (
    <AppModal visible animationType="fade" onClose={() => onClose(index)} onDismiss={() => undefined} statusBarTranslucent>
      <View style={styles.screen}>
        <FlatList
          key={width}
          data={photos}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={index}
          initialNumToRender={1}
          windowSize={3}
          getItemLayout={(_, item) => ({ length: width, offset: width * item, index: item })}
          keyExtractor={(photo) => photo.name}
          scrollEventThrottle={32}
          onScroll={(event) => setIndex(photoPageAt(event.nativeEvent.contentOffset.x, width, photos.length))}
          renderItem={({ item, index: position }) => (
            <Image
              source={{ uri: placePhotoUrl(item.name) }}
              style={{ width, height: "100%" }}
              resizeMode="contain"
              accessibilityLabel={`${placeName}, photo ${position + 1} of ${photos.length}`}
            />
          )}
        />
        <View style={[styles.top, { paddingTop: Math.max(insets.top, 12) }]} pointerEvents="box-none">
          <Text style={styles.count}>{`${index + 1} / ${photos.length}`}</Text>
          <Pressable onPress={() => onClose(index)} style={styles.close} hitSlop={8} accessibilityRole="button">
            <Text style={styles.closeText}>Close</Text>
          </Pressable>
        </View>
        {credit ? (
          <Text style={[styles.credit, { bottom: Math.max(insets.bottom, 12) + 8 }]} numberOfLines={2}>
            Photo: {credit}
          </Text>
        ) : null}
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  top: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  count: { color: "#ffffff", fontFamily: "System", fontSize: 15 },
  close: { minHeight: 44, minWidth: 44, justifyContent: "center", alignItems: "flex-end" },
  closeText: { color: "#ffffff", fontFamily: "PixelifySans_600SemiBold", fontSize: 16 },
  credit: { position: "absolute", left: 16, right: 16, color: "#d0d0d0", fontFamily: "System", fontSize: 12, textAlign: "center" },
});
