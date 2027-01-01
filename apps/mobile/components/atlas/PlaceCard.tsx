import { notesTitle } from "@via-mx/shared/domain/place-notes";
import { formatReviewCount, googlePlaceUrl, hoursForToday, priceLabel, todayIso } from "@via-mx/shared/domain/text";
import { keptText, usedOnTripsText } from "@via-mx/shared/domain/trip-places";
import type {
  AtlasSnapshot,
  ItineraryStopRecord,
  ListRecord,
  NoteSourceLink,
  PlaceNoteRecord,
  PlaceRecord,
  PlaceSourceRecord,
  TripDayRecord,
} from "@via-mx/shared/domain/types";
import { mapEmojiContext } from "@via-mx/shared/places/locale";
import { tagLabel } from "@via-mx/shared/places/taxonomy";
import { useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { CompositionEditor } from "@/components/atlas/CompositionEditor";
import { HeardFrom, emptyHeard, heardSource } from "@/components/atlas/HeardFrom";
import { PasteLinkPanel } from "@/components/atlas/PasteLinkPanel";
import { PinIconPicker, PricePicker, TagPicker } from "@/components/atlas/PlaceAttributes";
import { PlacePhotos } from "@/components/atlas/PlacePhotos";
import { PlaceMenu } from "@/components/atlas/PlaceMenu";
import { PlacePin } from "@/components/atlas/PlacePin";
import { tripsUsing } from "@/lib/atlas/load-atlas";
import { keepTripPlace } from "@/lib/atlas/writes";
import { notesForPlace } from "@/lib/sources/notes-for-place";
import { isBookingSource, linksForPlace } from "@/lib/sources/place-links";
import { isMenuNote, isMenuSource, menuForPlace, servesFood } from "@/lib/sources/place-menu";
import { sourceName, whyAdded } from "@/lib/sources/why-added";
import { useTheme } from "@/providers/ThemeProvider";

export function PlaceCard({
  place,
  list,
  map,
  sources = [],
  notes = [],
  noteLinks = [],
  days = [],
  stops = [],
  busy,
  onBack,
  onShowOnMap,
  onToggleVisited,
  onToggleFavorite,
  onSavePlace,
  onSaveComposition,
  onDeletePlace,
  onAddToDay,
  onSaveNote,
  onPasteCommitted,
  onFindMenu,
  onShareNotes,
  onShareMyNote,
  canKeep = false,
  snapshot,
}: {
  place: PlaceRecord;
  list: ListRecord | undefined;
  map: { countryCode?: string | null; centerLat: number; centerLng: number; id?: string; title?: string };
  sources?: PlaceSourceRecord[];
  notes?: PlaceNoteRecord[];
  noteLinks?: NoteSourceLink[];
  days?: TripDayRecord[];
  stops?: ItineraryStopRecord[];
  busy?: boolean;
  onBack: () => void;
  onShowOnMap?: () => void;
  onToggleVisited?: () => void;
  onToggleFavorite?: () => void;
  onSavePlace?: (patch: {
    personalNotes: string;
    icon: string | null;
    tags: string[];
    priceLevel: number | null;
    visitedOn?: string | null;
  }) => void;
  onSaveComposition?: (composition: { slices: { key: string; weight: number }[]; source: "user" }) => void;
  onDeletePlace?: () => void;
  onPasteCommitted?: () => void;
  onFindMenu?: () => void;
  onShareNotes?: (share: boolean) => void;
  /** Set when other people are on this map and you have a note they could read. */
  onShareMyNote?: (share: boolean) => void;
  /** Someone else's place on a trip, which this person could save to their own city. */
  canKeep?: boolean;
  snapshot?: AtlasSnapshot;
  onAddToDay?: (dayId: string) => void;
  onSaveNote?: (body: string) => void;
}) {
  const theme = useTheme();
  const [personalNotes, setPersonalNotes] = useState(place.personalNotes ?? "");
  const [visitedOn, setVisitedOn] = useState(place.visitedOn ?? todayIso());
  const [icon, setIcon] = useState(place.icon);
  const [tags, setTags] = useState(place.tags);
  const [priceLevel, setPriceLevel] = useState(place.priceLevel);
  const [heard, setHeard] = useState(emptyHeard);
  const [noteBody, setNoteBody] = useState("");
  const [dayId, setDayId] = useState(days[0]?.id ?? "");
  const [pickersOpen, setPickersOpen] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [kept, setKept] = useState<string | null>(null);
  const [keeping, setKeeping] = useState(false);
  const [tab, setTab] = useState<"details" | "menu">("details");

  const hours = hoursForToday(place.weekdayHours);
  const reviews = formatReviewCount(place.userRatingsTotal);
  const price = priceLabel(place.priceLevel);
  const placeSources = sources.filter((source) => source.placeId === place.id && !isMenuSource(source) && !isBookingSource(source));
  const links = linksForPlace(place, sources);
  const menu = menuForPlace(place.id, notes, sources);
  const hasMenuTab = Boolean(menu) || (servesFood(place) && Boolean(onFindMenu));
  const recorded = notesForPlace(place.id, notes, sources, noteLinks)
    .filter((item) => !isMenuNote(item.note))
    .map((item) => ({ ...item, sources: item.sources.filter((source) => !isBookingSource(source)) }));
  const why = whyAdded(place, recorded, placeSources);
  const otherNotes = recorded.filter((item) => item.note.id !== why?.noteId);

  function confirmDuplicate(day: string) {
    const duplicate = stops.some((stop) => stop.dayId === day && stop.placeId === place.id);
    if (!duplicate) {
      onAddToDay?.(day);
      return;
    }
    Alert.alert("Add again?", "That place is already on this day. Add it again?", [
      { text: "Cancel", style: "cancel" },
      { text: "Add", onPress: () => onAddToDay?.(day) },
    ]);
  }

  async function keep() {
    setKeeping(true);
    try {
      setKept(keptText(place.name, await keepTripPlace(place.mapId, place.id)));
    } catch (error) {
      setKept(error instanceof Error ? error.message : "Could not keep this place.");
    } finally {
      setKeeping(false);
    }
  }

  async function confirmRemove() {
    const warning = place.linked ? null : usedOnTripsText(await tripsUsing({ placeId: place.id }), "place");
    Alert.alert(place.linked ? "Remove from trip?" : "Remove place?", [removeText(place), warning].filter(Boolean).join(" "), [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: onDeletePlace },
    ]);
  }

  return (
    <View style={styles.scroll}>
      <Pressable onPress={onBack} accessibilityRole="button">
        <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>Back to {map.title ?? "list"}</Text>
      </Pressable>
      <View style={styles.header}>
        <PlacePin place={place} list={list} mapContext={mapEmojiContext(map)} selected visited={place.visited} size={44} />
        <View style={styles.headerText}>
          <Text style={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 12, textTransform: "uppercase" }}>
            {list?.name ?? "Place"}
          </Text>
          <Text style={{ color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: 28, lineHeight: 34 }}>{place.name}</Text>
        </View>
      </View>
      {hasMenuTab && tab === "menu" ? (
        <>
          <Pressable onPress={() => setTab("details")} accessibilityRole="button" style={styles.link}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Back to details</Text>
          </Pressable>
          <PlaceMenu menu={menu} onFindMenu={onFindMenu} />
        </>
      ) : (
      <>
      <View style={[styles.why, { backgroundColor: theme.map, borderColor: theme.accent }]}>
        <Text style={{ color: theme.lilac, fontFamily: "PixelifySans_600SemiBold", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>
          Why it&apos;s here
        </Text>
        <Text style={{ color: why ? theme.text : theme.muted, fontFamily: "System", fontSize: 16, lineHeight: 23 }}>
          {why?.text ?? "No reason recorded yet."}
        </Text>
        {why?.from ? (
          <Text style={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 12 }}>From {why.from}</Text>
        ) : null}
      </View>
      <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14 }}>
        {place.rating != null ? (
          <Text style={{ fontWeight: "700" }}>{place.rating.toFixed(1)}</Text>
        ) : (
          "No rating yet"
        )}
        {reviews ? <Text style={{ color: theme.muted }}>{` · ${reviews}`}</Text> : null}
        {price ? <Text style={{ color: theme.muted }}>{` · ${price}`}</Text> : null}
      </Text>
      {hours ? <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14 }}>{hours}</Text> : null}
      <View style={styles.linkRow}>
        <LinkButton
          label="Directions"
          role="link"
          onPress={() => void Linking.openURL(googlePlaceUrl(place))}
          color={theme.accentInk}
          borderColor={theme.accent}
          backgroundColor={theme.accent}
        />
        {links.booking ? (
          <LinkButton label="Book" role="link" onPress={() => void Linking.openURL(links.booking!)} color={theme.text} borderColor={theme.accent} />
        ) : null}
        {links.website ? (
          <LinkButton label="Website" role="link" onPress={() => void Linking.openURL(links.website!)} color={theme.text} borderColor={theme.accent} />
        ) : null}
        {hasMenuTab ? (
          <LinkButton label="Menu" role="button" onPress={() => setTab("menu")} color={theme.text} borderColor={theme.accent} />
        ) : null}
        {onShowOnMap ? (
          <LinkButton
            label={links.booking && links.website && hasMenuTab ? "Map" : "Show on map"}
            accessibilityLabel="Show on map"
            role="button"
            onPress={onShowOnMap}
            color={theme.text}
            borderColor={theme.hairline}
          />
        ) : null}
      </View>
      <PlacePhotos place={place} />
      {onToggleVisited || onToggleFavorite ? (
        <View style={styles.actions}>
          {onToggleVisited ? (
            <Pressable
              disabled={busy}
              onPress={onToggleVisited}
              style={[
                styles.actionBtn,
                { backgroundColor: place.visited ? theme.accent : "transparent", borderColor: place.visited ? theme.accent : theme.hairline, opacity: busy ? 0.5 : 1 },
              ]}
              accessibilityRole="button"
            >
              <Text style={{ color: place.visited ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold" }}>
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
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{place.isFavorite ? "Favorited" : "Favorite"}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {place.address ? <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 14 }}>{place.address}</Text> : null}
      {place.weekdayHours.length > 1
        ? place.weekdayHours.map((line) => (
            <Text key={line} style={{ color: theme.muted, fontFamily: "System", fontSize: 13 }}>
              {line}
            </Text>
          ))
        : null}
      {onPasteCommitted && snapshot ? (
        <Pressable onPress={() => setPasting((v) => !v)} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Paste a link</Text>
        </Pressable>
      ) : null}
      {pasting && onPasteCommitted && snapshot ? (
        <PasteLinkPanel
          snapshot={snapshot}
          placeId={place.id}
          busy={busy}
          onDone={() => {
            setPasting(false);
            onPasteCommitted();
          }}
        />
      ) : null}

      {place.tags.length > 0 ? (
        <View style={styles.tags}>
          {place.tags.map((tag) => (
            <View key={tag} style={[styles.tag, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 12 }}>{tagLabel(tag)}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {placeSources.length > 0 || otherNotes.length > 0 ? (
        <View style={styles.notes}>
          <Text style={{ color: theme.lilac, fontFamily: "PixelifySans_600SemiBold", fontSize: 12, letterSpacing: 1, textTransform: "uppercase" }}>
            Where we heard about it
          </Text>
          {placeSources.map((source) => (
            <View key={source.id} style={[styles.noteCard, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 14 }}>
                {sourceName(source)}
              </Text>
              {source.snippet ? (
                <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 13, marginTop: 4 }}>{source.snippet}</Text>
              ) : null}
            </View>
          ))}
          {otherNotes.map(({ note, sources: attached, missing }) => (
            <View key={note.id} style={[styles.noteCard, { backgroundColor: theme.map }]}>
              <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14, lineHeight: 20 }}>{note.body}</Text>
              {missing ? (
                <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 12, marginTop: 4 }}>Source not recorded</Text>
              ) : (
                attached.map((source) => (
                  <Text key={source.id} style={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 12, marginTop: 4 }}>
                    {sourceName(source)}
                  </Text>
                ))
              )}
            </View>
          ))}
        </View>
      ) : null}

      {days.length > 0 && onAddToDay ? (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Add to day</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayRow}>
            {days.map((day) => (
              <Pressable
                key={day.id}
                onPress={() => {
                  setDayId(day.id);
                  confirmDuplicate(day.id);
                }}
                style={[styles.dayChip, { backgroundColor: dayId === day.id ? theme.accent : theme.map }]}
              >
                <Text style={{ color: dayId === day.id ? theme.accentInk : theme.text, fontSize: 13 }}>
                  Day {day.dayNumber}
                  {day.title ? ` · ${day.title}` : ""}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {onSaveNote ? (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Add a note</Text>
          <TextInput
            value={noteBody}
            onChangeText={setNoteBody}
            multiline
            placeholder="What stood out?"
            placeholderTextColor={theme.muted}
            style={[styles.notesInput, { borderColor: theme.hairline, color: theme.text }]}
          />
          <HeardFrom value={heard} onChange={setHeard} />
          <Pressable
            disabled={busy || (!noteBody.trim() && !heardSource(heard))}
            onPress={() => {
              onSaveNote(noteBody.trim());
              setNoteBody("");
              setHeard(emptyHeard);
            }}
            style={[styles.actionBtn, { backgroundColor: theme.accent, borderColor: theme.accent, opacity: busy ? 0.5 : 1 }]}
          >
            <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Save note</Text>
          </Pressable>
        </View>
      ) : null}

      {onSavePlace ? (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Your notes</Text>
          <TextInput
            value={personalNotes}
            onChangeText={setPersonalNotes}
            multiline
            style={[styles.notesInput, { borderColor: theme.hairline, color: theme.text }]}
          />
          <Text style={[styles.sectionLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Visit date</Text>
          <TextInput
            value={visitedOn}
            onChangeText={setVisitedOn}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.muted}
            style={[styles.dateInput, { borderColor: theme.hairline, color: theme.text }]}
          />
          <Pressable onPress={() => setPickersOpen((v) => !v)}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Pin, tags, and price</Text>
          </Pressable>
          {pickersOpen ? (
            <View style={{ gap: 10 }}>
              <PinIconPicker selectedId={icon} onSelect={setIcon} />
              <TagPicker tags={tags} onChange={setTags} />
              <PricePicker value={priceLevel} onChange={setPriceLevel} />
            </View>
          ) : null}
          <Pressable
            disabled={busy}
            onPress={() => onSavePlace({ personalNotes, icon, tags, priceLevel, visitedOn })}
            style={[styles.actionBtn, { borderColor: theme.hairline, opacity: busy ? 0.5 : 1 }]}
          >
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Save place</Text>
          </Pressable>
        </View>
      ) : null}

      {onSaveComposition ? (
        <CompositionEditor place={place} map={map} busy={busy} onSave={onSaveComposition} />
      ) : null}
      {place.linked?.mine === false && place.personalNotes ? (
        <View style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>Their notes</Text>
          <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14, lineHeight: 20 }}>{place.personalNotes}</Text>
        </View>
      ) : null}
      {(place.othersNotes ?? []).map((note) => (
        <View key={`${note.by}:${note.body}`} style={styles.section}>
          <Text style={[styles.sectionLabel, { color: theme.text, fontFamily: "PixelifySans_600SemiBold" }]}>{notesTitle(note.by)}</Text>
          <Text style={{ color: theme.text, fontFamily: "System", fontSize: 14, lineHeight: 20 }}>{note.body}</Text>
        </View>
      ))}
      {onShareMyNote ? (
        <View style={styles.shareNotes}>
          <Text style={{ color: theme.text, flex: 1, fontFamily: "System", fontSize: 14 }}>Show your notes to people on this map</Text>
          <Switch
            value={place.sharesNotes ?? false}
            onValueChange={onShareMyNote}
            disabled={busy}
            trackColor={{ true: theme.accent }}
            accessibilityLabel="Show your notes to people on this map"
          />
        </View>
      ) : null}
      {onShareNotes ? (
        <View style={styles.shareNotes}>
          <Text style={{ color: theme.text, flex: 1, fontFamily: "System", fontSize: 14 }}>Show your notes to people on this trip</Text>
          <Switch
            value={place.linked?.shareNotes ?? false}
            onValueChange={onShareNotes}
            disabled={busy}
            trackColor={{ true: theme.accent }}
            accessibilityLabel="Show your notes to people on this trip"
          />
        </View>
      ) : null}
      {canKeep ? (
        <View style={styles.section}>
          <Pressable
            disabled={busy || keeping}
            onPress={() => void keep()}
            style={[styles.actionBtn, { borderColor: theme.accent, opacity: busy || keeping ? 0.5 : 1 }]}
            accessibilityRole="button"
          >
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Keep in my city</Text>
          </Pressable>
          {kept ? <Text accessibilityLiveRegion="polite" style={{ color: theme.text, fontFamily: "System", fontSize: 14 }}>{kept}</Text> : null}
        </View>
      ) : null}
      {onDeletePlace ? (
        <Pressable
          disabled={busy}
          onPress={() => void confirmRemove()}
          style={{ marginTop: 8, opacity: busy ? 0.5 : 1 }}
        >
          <Text style={{ color: theme.rose, fontFamily: "PixelifySans_600SemiBold" }}>{place.linked ? "Remove from trip" : "Remove place"}</Text>
        </Pressable>
      ) : null}
      </>
      )}
    </View>
  );
}

function removeText(place: PlaceRecord): string {
  if (!place.linked) return `Remove ${place.name} from this map?`;
  return `${place.name} also comes out of the day plan, but stays in ${place.linked.mine ? "your" : "its owner's"} city.`;
}

/** One of the row of links under the rating. They share one line, so text shrinks before it wraps. */
function LinkButton({
  label,
  accessibilityLabel = label,
  role,
  onPress,
  color,
  borderColor,
  backgroundColor = "transparent",
}: {
  label: string;
  accessibilityLabel?: string;
  role: "link" | "button";
  onPress: () => void;
  color: string;
  borderColor: string;
  backgroundColor?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.actionBtn, styles.linkBtn, { borderColor, backgroundColor }]}
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ color, fontFamily: "PixelifySans_600SemiBold", width: "100%", textAlign: "center" }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  linkRow: { flexDirection: "row", gap: 6 },
  linkBtn: { flexGrow: 1, flexShrink: 1, paddingHorizontal: 6 },
  scroll: { padding: 16, gap: 12, paddingBottom: 40 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  headerText: { flex: 1, minWidth: 0 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  actionBtn: {
    minHeight: 44,
    borderRadius: 2,
    borderWidth: 2,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { borderRadius: 2, paddingHorizontal: 10, paddingVertical: 4 },
  notes: { gap: 8 },
  why: { borderLeftWidth: 4, borderRadius: 2, padding: 12, gap: 6 },
  link: { minHeight: 44, justifyContent: "center" },
  noteCard: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  section: { gap: 8, marginTop: 4 },
  sectionLabel: { fontSize: 14 },
  shareNotes: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  notesInput: { borderWidth: 2, borderRadius: 2, padding: 12, minHeight: 72, fontFamily: "System", textAlignVertical: "top" },
  dateInput: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontFamily: "System" },
  dayRow: { gap: 8 },
  dayChip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
});