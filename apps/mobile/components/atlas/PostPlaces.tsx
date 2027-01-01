import { cityToStart, EVERYWHERE, newCity } from "@via-mx/shared/domain/filing";
import type { ListRecord } from "@via-mx/shared/domain/types";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { findPostPlaces, savePostPlaces, type FoundPlace } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const SAVED_POSTS_LIST = "Saved from posts";

/** Fills in the places named in a link, caption, screenshot or typed name, for the person to confirm. */
export function PostPlaces({
  mapId,
  lists,
  initialText = "",
  fromPicture = false,
  unreadable = false,
  onSaved,
}: {
  /** The open map, or null when shared from another app. */
  mapId: string | null;
  lists: ListRecord[];
  initialText?: string;
  fromPicture?: boolean;
  unreadable?: boolean;
  /** The map to show next, which may not be the one that was open. */
  onSaved: (mapId: string) => void;
}) {
  const theme = useTheme();
  const [text, setText] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [found, setFound] = useState<FoundPlace[] | null>(null);
  const [choices, setChoices] = useState<{ id: string; title: string }[]>([]);
  const [choosingFor, setChoosingFor] = useState<string | null>(null);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const [listId, setListId] = useState<string | null>(null);
  const [busy, setBusy] = useState<"finding" | "saving" | null>(initialText.trim() ? "finding" : null);
  const [error, setError] = useState<string | null>(null);

  const lookUp = useCallback(
    async (words: string) => {
      try {
        const result = await findPostPlaces(mapId, words);
        if (result.link) setLink(result.link);
        setFound(result.places);
        setChoices(result.choices);
        setChoosingFor(null);
        setTicked(new Set(result.places.filter((item) => item.sure).map((item) => item.place.googlePlaceId)));
        setError(result.note);
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : "That could not be read. Try again.");
      } finally {
        setBusy(null);
      }
    },
    [mapId],
  );

  useEffect(() => {
    if (!initialText.trim()) return;
    const start = setTimeout(() => void lookUp(initialText), 0);
    return () => clearTimeout(start);
  }, [initialText, lookUp]);

  function find(words: string) {
    setBusy("finding");
    setError(null);
    void lookUp(words);
  }

  function toggle(id: string) {
    setTicked((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  const chosen = (found ?? []).filter((item) => ticked.has(item.place.googlePlaceId)).map((item) => ({ ...item.place, saveTo: item.saveTo }));
  const allHere = chosen.length > 0 && chosen.every((place) => place.saveTo === mapId);
  const mapName = (saveTo: string) => cityToStart(saveTo) ?? choices.find((choice) => choice.id === saveTo)?.title ?? "Everywhere";

  function saveIn(id: string, saveTo: string) {
    setFound((current) => current?.map((item) => (item.place.googlePlaceId === id ? { ...item, saveTo } : item)) ?? null);
    setChoosingFor(null);
  }

  async function save() {
    setBusy("saving");
    setError(null);
    try {
      const result = await savePostPlaces(mapId, { places: chosen, link, listId: allHere ? listId : null });
      onSaved(result.openMapId);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save. Try again.");
      setBusy(null);
    }
  }

  const heading = { color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 18 };
  const small = { color: theme.muted, fontFamily: "System", fontSize: 14, lineHeight: 20 };
  const listChoices = [{ id: null, name: SAVED_POSTS_LIST }, ...lists.filter((list) => list.name !== SAVED_POSTS_LIST)];

  return (
    <View style={styles.stack}>
      {link ? (
        <Text numberOfLines={1} style={small}>
          Link kept: {link.replace(/^https?:\/\//, "")}
        </Text>
      ) : null}
      {busy === "finding" ? (
        <View style={styles.row}>
          <ActivityIndicator color={theme.accent} />
          <Text style={small}>Finding places…</Text>
        </View>
      ) : null}
      {unreadable && !found?.length ? (
        <Text accessibilityRole="alert" style={{ color: theme.accent, fontFamily: "System" }}>
          Your phone could not read that picture. Type the place name instead.
        </Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={{ color: theme.accent, fontFamily: "System" }}>
          {error}
        </Text>
      ) : null}
      {found && found.length > 0 ? (
        <>
          <Text style={heading}>{found.length === 1 ? "Is this the place?" : "Are these the places?"}</Text>
          {found.map(({ asked, place, sure, saveTo }) => {
            const on = ticked.has(place.googlePlaceId);
            const choosing = choosingFor === place.googlePlaceId;
            const startable = place.city && !choices.some((choice) => choice.title.toLowerCase() === place.city!.toLowerCase()) ? [{ id: newCity(place.city), title: `New city: ${place.city}` }] : [];
            return (
              <View key={place.googlePlaceId} style={styles.group}>
              <Pressable
                onPress={() => toggle(place.googlePlaceId)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={place.name}
                style={[styles.place, { borderColor: on ? theme.accent : theme.hairline }]}
              >
                <View style={[styles.box, { borderColor: theme.accent, backgroundColor: on ? theme.accent : "transparent" }]}>
                  {on ? <Text style={{ color: theme.accentInk, fontSize: 14, fontWeight: "700" }}>✓</Text> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}>{place.name}</Text>
                  {place.address ? <Text style={small}>{place.address}</Text> : null}
                  {sure ? null : <Text style={[small, { color: theme.accent }]}>The post says “{asked}”. Check this one.</Text>}
                </View>
              </Pressable>
              {on ? (
                <Pressable
                  onPress={() => setChoosingFor(choosing ? null : place.googlePlaceId)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: choosing }}
                  accessibilityLabel={`Save ${place.name} to ${mapName(saveTo)}. Change`}
                  style={styles.saveTo}
                >
                  <Text style={[small, { flex: 1 }]}>
                    Save to <Text style={{ color: theme.text, fontWeight: "700" }}>{mapName(saveTo)}</Text>
                  </Text>
                  <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>{choosing ? "Close" : "Change"}</Text>
                </Pressable>
              ) : null}
              {on && choosing ? (
                <View style={styles.wrap}>
                  {[...startable, { id: EVERYWHERE, title: "Everywhere" }, ...choices].map((choice) => (
                    <Pressable
                      key={choice.id}
                      onPress={() => saveIn(place.googlePlaceId, choice.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: saveTo === choice.id }}
                      style={[styles.chip, { borderColor: saveTo === choice.id ? theme.accent : theme.hairline }]}
                    >
                      <Text style={{ color: theme.text }}>{choice.title}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
              </View>
            );
          })}
          {allHere ? (
            <>
          <Text style={small}>List</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
            {listChoices.map((list) => (
              <Pressable
                key={list.id ?? "new"}
                onPress={() => setListId(list.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: listId === list.id }}
                style={[styles.chip, { borderColor: listId === list.id ? theme.accent : theme.hairline }]}
              >
                <Text style={{ color: theme.text }}>{list.name}</Text>
              </Pressable>
            ))}
          </ScrollView>
            </>
          ) : null}
          <Pressable
            testID="save-post-places"
            disabled={busy !== null || chosen.length === 0}
            onPress={() => void save()}
            accessibilityRole="button"
            style={[styles.button, { backgroundColor: theme.accent, opacity: busy || chosen.length === 0 ? 0.5 : 1 }]}
          >
            <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}>
              {busy === "saving" ? "Saving…" : chosen.length === 1 ? "Save 1 place" : `Save ${chosen.length} places`}
            </Text>
          </Pressable>
        </>
      ) : null}
      {found && found.length === 0 && busy === null && !unreadable ? (
        <>
          <Text style={heading}>{fromPicture ? "No place found in that picture" : "Which place is it?"}</Text>
          <Text style={small}>
            {fromPicture
              ? "Try a screenshot where the name is clearly on screen, or type it below."
              : "Share a screenshot showing the name and we'll fill it in. Or paste the caption, or type the name."}
          </Text>
        </>
      ) : null}
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        accessibilityLabel="Caption or place name"
        placeholder={found && found.length > 0 ? "Not right? Type the place name" : "Paste a link, a caption, or a place name"}
        placeholderTextColor={theme.muted}
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <Pressable
        disabled={busy !== null || !text.trim()}
        onPress={() => find(text)}
        accessibilityRole="button"
        style={[styles.button, { borderWidth: 2, borderColor: theme.accent, opacity: busy || !text.trim() ? 0.5 : 1 }]}
      >
        <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}>Find places</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  place: { flexDirection: "row", gap: 12, borderWidth: 2, borderRadius: 2, padding: 12, minHeight: 56 },
  box: { width: 24, height: 24, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  chips: { gap: 8 },
  group: { gap: 4 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  saveTo: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: 4 },
  chip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, minHeight: 44, justifyContent: "center" },
  input: { borderWidth: 2, borderRadius: 2, padding: 12, fontFamily: "System", fontSize: 16, minHeight: 48 },
  button: { borderRadius: 2, minHeight: 48, alignItems: "center", justifyContent: "center" },
});
