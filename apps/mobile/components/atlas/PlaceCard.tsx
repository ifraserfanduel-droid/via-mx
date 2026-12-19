import { formatReviewCount, googlePlaceUrl, hoursForToday, priceLabel } from "@via-mx/shared/domain/text";
import type { ListRecord, PlaceNoteRecord, PlaceRecord, PlaceSourceRecord } from "@via-mx/shared/domain/types";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { tagLabel } from "@via-mx/shared/places/taxonomy";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

import { PlacePin } from "@/components/atlas/PlacePin";
import { useTheme } from "@/providers/ThemeProvider";

export function PlaceCard({
  place,
  list,
  map,
  sources = [],
  notes = [],
  busy,
  onBack,
  onShowOnMap,
  onToggleVisited,
  onToggleFavorite,
}: {
  place: PlaceRecord;
  list: ListRecord | undefined;
  map: { countryCode?: string | null; centerLat: number; centerLng: number };
  sources?: PlaceSourceRecord[];
  notes?: PlaceNoteRecord[];
  busy?: boolean;
  onBack: () => void;
  onShowOnMap?: () => void;
  onToggleVisited?: () => void;
  onToggleFavorite?: () => void;
}) {
  const theme = useTheme();
  const hours = hoursForToday(place.weekdayHours);
  const reviews = formatReviewCount(place.userRatingsTotal);
  const price = priceLabel(place.priceLevel);
  const placeSources = sources.filter((source) => source.placeId === place.id);
  const placeNotes = notes.filter((note) => note.placeId === place.id);
  const hasNotes = Boolean(place.researchNotes || place.personalNotes || placeSources.length > 0 || placeNotes.length > 0);

  return (
    <View style={styles.scroll}>
      <Pressable onPress={onBack} accessibilityRole="button">
        <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold", fontSize: 14 }}>Back to list</Text>
      </Pressable>
      <View style={styles.header}>
        <PlacePin place={place} list={list} mapContext={mapEmojiContext(map)} selected visited={place.visited} size={44} />
        <View style={styles.headerText}>
          <Text style={{ color: theme.muted, fontFamily: "SourceSans3_600SemiBold", fontSize: 12, textTransform: "uppercase" }}>
            {list?.name ?? "Place"}
          </Text>
          <Text style={{ color: theme.text, fontFamily: "Lora_600SemiBold", fontSize: 28, lineHeight: 34 }}>{place.name}</Text>
        </View>
      </View>
      <View style={[styles.photos, { backgroundColor: theme.map, borderColor: theme.hairline }]}>
        <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>
          {place.photoRefs && place.photoRefs.length > 0 ? `${place.photoRefs.length} photos` : "Photos"}
        </Text>
      </View>
      <View style={styles.actions}>
        {onShowOnMap ? (
          <Pressable onPress={onShowOnMap} style={[styles.actionBtn, { borderColor: theme.hairline }]} accessibilityRole="button">
            <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>Show on map</Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => void Linking.openURL(googlePlaceUrl(place))}
          style={[styles.actionBtn, { backgroundColor: theme.brand, borderColor: theme.brand }]}
          accessibilityRole="link"
        >
          <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Directions</Text>
        </Pressable>
      </View>
      <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>
        {place.rating != null ? (
          <Text style={{ fontFamily: "SourceSans3_600SemiBold" }}>{place.rating.toFixed(1)}</Text>
        ) : (
          "No rating yet"
        )}
        {reviews ? <Text style={{ color: theme.muted }}>{` · ${reviews}`}</Text> : null}
        {price ? <Text style={{ color: theme.muted }}>{` · ${price}`}</Text> : null}
      </Text>
      {onToggleVisited || onToggleFavorite ? (
        <View style={styles.actions}>
          {onToggleVisited ? (
            <Pressable
              disabled={busy}
              onPress={onToggleVisited}
              style={[
                styles.actionBtn,
                { backgroundColor: place.visited ? theme.brand : "transparent", borderColor: place.visited ? theme.brand : theme.hairline, opacity: busy ? 0.5 : 1 },
              ]}
              accessibilityRole="button"
            >
              <Text style={{ color: place.visited ? "#fff" : theme.text, fontFamily: "SourceSans3_600SemiBold" }}>
                {place.visited ? "Visited" : "Mark as visited"}
              </Text>
            </Pressable>
          ) : null}
          {onToggleFavorite ? (
            <Pressable
              disabled={busy}
              onPress={onToggleFavorite}
              style={[styles.actionBtn, { borderColor: theme.hairline, opacity: busy ? 0.5 : 1 }]}
              accessibilityRole="button"
            >
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{place.isFavorite ? "Favorited" : "Favorite"}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {place.address ? <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>{place.address}</Text> : null}
      {hours ? <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14 }}>{hours}</Text> : null}
      {place.weekdayHours.length > 1
        ? place.weekdayHours.map((line) => (
            <Text key={line} style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13 }}>
              {line}
            </Text>
          ))
        : null}
      {place.tags.length > 0 ? (
        <View style={styles.tags}>
          {place.tags.map((tag) => (
            <View key={tag} style={[styles.tag, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 12 }}>{tagLabel(tag)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {hasNotes ? (
        <View style={styles.notes}>
          <Text style={{ color: theme.lilac, fontFamily: "SourceSans3_600SemiBold", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>
            Where we heard about it
          </Text>
          {placeSources.map((source) => (
            <View key={source.id} style={[styles.noteCard, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold", fontSize: 14 }}>
                {source.title || source.authorName || source.sourceType}
              </Text>
              {source.snippet ? (
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 13, marginTop: 4 }}>{source.snippet}</Text>
              ) : null}
            </View>
          ))}
          {placeNotes.map((note) => (
            <View key={note.id} style={[styles.noteCard, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14, lineHeight: 20 }}>{note.body}</Text>
            </View>
          ))}
          {place.researchNotes && !placeNotes.some((note) => note.body === place.researchNotes?.trim()) ? (
            <View style={[styles.noteCard, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14, lineHeight: 20 }}>{place.researchNotes}</Text>
              {placeSources.length === 0 ? (
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular", fontSize: 12, marginTop: 4 }}>Source not recorded</Text>
              ) : null}
            </View>
          ) : null}
          {place.personalNotes ? (
            <View>
              <Text style={{ color: theme.muted, fontFamily: "SourceSans3_600SemiBold", fontSize: 12, textTransform: "uppercase" }}>Notes</Text>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 14, lineHeight: 20, marginTop: 4 }}>
                {place.personalNotes}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  headerText: { flex: 1, minWidth: 0 },
  photos: {
    height: 120,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionBtn: {
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  notes: { gap: 8 },
  noteCard: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
});
