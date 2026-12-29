import type { AtlasSnapshot, PlaceSearchResult } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import { ModalScreen } from "@/components/ui/ModalScreen";

import { commitImportedLink, previewImportedLink } from "@/lib/web-api";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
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

export function PasteLinkSheet({
  visible,
  snapshot,
  placeId,
  busy,
  onClose,
  onCommitted,
}: {
  visible: boolean;
  snapshot: AtlasSnapshot;
  placeId?: string | null;
  busy?: boolean;
  onClose: () => void;
  onCommitted: () => void;
}) {
  const theme = useTheme();
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [listId, setListId] = useState(snapshot.lists[0]?.id ?? "");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [matches, setMatches] = useState<PlaceSearchResult[]>([]);
  const [reading, setReading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setUrl("");
    setNote("");
    setPreview(null);
    setMatches([]);
    setError(null);
  }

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
      reset();
      onCommitted();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save.");
    } finally {
      setSaving(false);
    }
  }

  function dismiss() {
    reset();
    onClose();
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={dismiss}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={styles.header}>
          <CloseHitTarget
            onPress={() => {
              reset();
              onClose();
            }}
            textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}
            style={{ alignItems: "flex-start" }}
          />
          <Text style={[styles.title, { fontFamily: "Silkscreen_700Bold", color: theme.text }]}>Add from a link</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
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
              {preview.note ? <Text style={{ color: theme.muted, marginTop: 4 }}>{preview.note}</Text> : null}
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
                  <Text style={[styles.label, { color: theme.lilac }]}>List for a new place</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.listRow}>
                    {snapshot.lists.map((list) => (
                      <Pressable
                        key={list.id}
                        onPress={() => setListId(list.id)}
                        style={[styles.chip, { borderColor: listId === list.id ? theme.accent : theme.hairline }]}
                      >
                        <Text style={{ color: theme.text }}>{list.name}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  {matches.length > 0 ? (
                    <View style={{ marginTop: 12, gap: 8 }}>
                      <Text style={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold" }}>Matching places</Text>
                      {matches.map((match) => (
                        <Pressable
                          key={match.googlePlaceId}
                          disabled={saving || busy}
                          onPress={() => void save(match)}
                          style={[styles.match, { borderColor: theme.hairline }]}
                        >
                          <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{match.name}</Text>
                          <Text style={{ color: theme.muted, fontSize: 13 }}>{match.address}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : (
                    <Pressable
                      disabled={saving || busy || !listId}
                      onPress={() => void save()}
                      style={[styles.btn, { backgroundColor: theme.accent, marginTop: 12 }]}
                    >
                      <Text style={{ color: theme.accentInk, fontFamily: "PixelifySans_600SemiBold" }}>Save without place match</Text>
                    </Pressable>
                  )}
                </>
              )}
            </View>
          ) : null}
        </ScrollView>
      </ModalScreen>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16 },
  title: { fontSize: 18 },
  body: { padding: 16, gap: 10, paddingBottom: 40 },
  input: { borderWidth: 2, borderRadius: 2, padding: 12, fontFamily: "System", fontSize: 16 },
  btn: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
  preview: { borderWidth: 2, borderRadius: 2, padding: 12, marginTop: 8 },
  label: { fontFamily: "PixelifySans_600SemiBold", fontSize: 12, textTransform: "uppercase", marginTop: 8 },
  listRow: { gap: 8, paddingVertical: 4 },
  chip: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 6 },
  match: { borderWidth: 2, borderRadius: 2, padding: 10 },
});