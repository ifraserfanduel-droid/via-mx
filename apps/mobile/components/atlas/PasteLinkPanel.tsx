import { ownLists } from "@via-mx/shared/domain/trip-places";
import type { AtlasSnapshot, PlaceSearchResult } from "@via-mx/shared/domain/types";
import { useState, useMemo } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ScrollView as SwipeRow } from "react-native-gesture-handler";

import { commitImportedLink, previewImportedLink } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

interface LinkPreview {
  finalUrl: string;
  type: string;
  title: string | null;
  authorName: string | null;
  snippet: string | null;
  siteName: string | null;
  note: string | null;
}

export function PasteLinkPanel({
  snapshot,
  placeId,
  busy,
  onDone,
}: {
  snapshot: AtlasSnapshot;
  placeId?: string | null;
  busy?: boolean;
  onDone: () => void;
}) {
  const theme = useTheme();
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const lists = useMemo(() => ownLists(snapshot.lists), [snapshot.lists]);
  const [listId, setListId] = useState(lists[0]?.id ?? "");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [matches, setMatches] = useState<PlaceSearchResult[]>([]);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function readLink() {
    const text = url.trim();
    if (!text) return;
    setReading(true);
    setError(null);
    try {
      const result = await previewImportedLink(snapshot.map.id, text);
      setPreview(result.preview as LinkPreview);
      setMatches((result.results ?? []) as PlaceSearchResult[]);
      const snippet = (result.preview as LinkPreview)?.snippet;
      if (!note && snippet) setNote(snippet);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not read link.");
      setPreview(null);
      setMatches([]);
    } finally {
      setReading(false);
    }
  }

  async function save(match?: PlaceSearchResult) {
    if (!preview) return;
    setSaving(true);
    setError(null);
    try {
      await commitImportedLink(snapshot.map.id, {
        source: {
          type: preview.type,
          url: preview.finalUrl,
          title: preview.title,
          snippet: preview.snippet,
          authorName: preview.authorName,
          addedVia: "paste_link",
        },
        placeId: placeId ?? null,
        googlePlaceId: match?.googlePlaceId,
        name: match?.name,
        listId,
        lat: match?.lat,
        lng: match?.lng,
        address: match?.address,
        note,
      });
      setUrl("");
      setNote("");
      setPreview(null);
      setMatches([]);
      onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={[styles.box, { backgroundColor: theme.map }]}>
      <TextInput
        value={url}
        onChangeText={setUrl}
        placeholder="https://www.tiktok.com/…"
        placeholderTextColor={theme.muted}
        autoCapitalize="none"
        keyboardType="url"
        style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
      />
      <Pressable
        disabled={reading || saving || busy || !url.trim()}
        onPress={() => void readLink()}
        style={[styles.btn, { backgroundColor: theme.accent, opacity: reading ? 0.6 : 1 }]}
      >
        <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>{reading ? "Reading…" : "Read link"}</Text>
      </Pressable>
      {reading ? <ActivityIndicator color={theme.accent} /> : null}
      {error ? <Text style={{ color: theme.accent }}>{error}</Text> : null}
      {preview ? (
        <View style={[styles.preview, { borderColor: theme.hairline }]}>
          <Text style={{ fontFamily: "PixelifySans_600SemiBold", color: theme.text }}>
            {preview.title || preview.siteName || "Link read"}
          </Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note"
            placeholderTextColor={theme.muted}
            multiline
            style={[styles.input, { borderColor: theme.hairline, color: theme.text, marginTop: 8 }]}
          />
          {placeId ? (
            <Pressable
              disabled={saving || busy}
              onPress={() => void save()}
              style={[styles.btn, { backgroundColor: theme.accent, marginTop: 8 }]}
            >
              <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Add this source</Text>
            </Pressable>
          ) : (
            <>
              <SwipeRow horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listRow}>
                {lists.map((list) => (
                  <Pressable
                    key={list.id}
                    onPress={() => setListId(list.id)}
                    style={[styles.chip, { borderColor: listId === list.id ? theme.accent : theme.hairline }]}
                  >
                    <Text style={{ color: theme.text }}>{list.name}</Text>
                  </Pressable>
                ))}
              </SwipeRow>
              {matches.length > 0
                ? matches.map((match) => (
                    <Pressable
                      key={match.googlePlaceId}
                      disabled={saving || busy}
                      onPress={() => void save(match)}
                      style={[styles.match, { borderColor: theme.hairline }]}
                    >
                      <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{match.name}</Text>
                    </Pressable>
                  ))
                : (
                  <Pressable
                    disabled={saving || busy || !listId}
                    onPress={() => void save()}
                    style={[styles.btn, { backgroundColor: theme.accent, marginTop: 8 }]}
                  >
                    <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Save without place match</Text>
                  </Pressable>
                )}
            </>
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 2, padding: 12, gap: 8, marginTop: 8 },
  input: { borderWidth: 2, borderRadius: 2, padding: 10, fontFamily: "System", fontSize: 16 },
  btn: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
  preview: { borderWidth: 2, borderRadius: 2, padding: 10 },
  listRow: { gap: 8, paddingVertical: 8 },
  chip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 6 },
  match: { borderWidth: 2, borderRadius: 2, padding: 10, marginTop: 6 },
});