import { SHARE_TITLE_LIMIT, type MapShare, type ShareDraft } from "@via-mx/shared/domain/shares";
import type { ListRecord, PlaceRecord } from "@via-mx/shared/domain/types";
import * as Clipboard from "expo-clipboard";
import { useState } from "react";
import { Alert, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from "react-native";

import { StoredIcon } from "@/components/icons/ViaIcon";
import { AppModal } from "@/components/ui/AppModal";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { ModalScreen } from "@/components/ui/ModalScreen";
import { deleteShare, saveShare, shareUrl } from "@/lib/atlas/shares";
import { useTheme } from "@/providers/ThemeProvider";

/** Names a version of a map and picks its places. The map itself stays private. */
export function ShareSheet({
  start,
  updatedAt,
  places,
  lists,
  onClose,
  onChanged,
}: {
  start: ShareDraft;
  /** When this version was last saved, so places added since stand out. */
  updatedAt: string | null;
  places: readonly PlaceRecord[];
  lists: readonly ListRecord[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const theme = useTheme();
  const [draft, setDraft] = useState(start);
  const [saved, setSaved] = useState<MapShare | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const chosen = new Set(draft.placeIds);
  // Fixed when the screen opens, so nothing moves while someone is ticking.
  const [ordered] = useState(() => {
    const picked = new Set(places.filter((place) => start.placeIds.includes(place.id)).map((place) => place.listId));
    return [...lists.filter((list) => picked.has(list.id)), ...lists.filter((list) => !picked.has(list.id))];
  });
  const heading = { color: theme.text, fontFamily: "Silkscreen_700Bold", fontSize: 18 } as const;
  const label = { color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 } as const;
  const small = { color: theme.muted, fontFamily: "System", fontSize: 13 } as const;

  function toggle(id: string) {
    setDraft((current) => ({
      ...current,
      placeIds: chosen.has(id) ? current.placeIds.filter((item) => item !== id) : [...current.placeIds, id],
    }));
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const known = new Set(places.map((place) => place.id));
    void run(async () => setSaved(await saveShare({ ...draft, placeIds: draft.placeIds.filter((id) => known.has(id)) })));
  }

  function confirmDelete(id: string) {
    Alert.alert(`Delete ${draft.title}?`, "The link stops working. Your map and its places stay as they are.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          void run(async () => {
            await deleteShare(id);
            onClose();
          }),
      },
    ]);
  }

  const canSave = !busy && draft.title.trim().length > 0 && draft.placeIds.length > 0;

  return (
    <AppModal visible animationType="slide" presentationStyle="pageSheet" onClose={onClose}>
      <ModalScreen style={{ backgroundColor: theme.bg }}>
        <View style={styles.header}>
          <CloseHitTarget onPress={onClose} label={saved ? "Done" : "Close"} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }} />
        </View>
        {saved ? (
          <View style={styles.body}>
            <Text style={heading}>{saved.isPublic ? "Ready to share" : "Saved, switched off"}</Text>
            <Text style={label}>{saved.title}</Text>
            <Text style={small}>
              {saved.placeIds.length === 1 ? "1 place" : `${saved.placeIds.length} places`}
              {" · "}
              {!saved.isPublic ? "nobody else can open it" : saved.inDiscover ? "link and Discover" : "link only"}
            </Text>
            {saved.isPublic ? (
              <>
                <Text selectable style={small}>
                  {shareUrl(saved.slug)}
                </Text>
                <Pressable
                  onPress={() => void Share.share({ message: `${saved.title}: ${shareUrl(saved.slug)}` })}
                  accessibilityRole="button"
                  style={[styles.primary, { backgroundColor: theme.accent }]}
                >
                  <Text style={[label, { color: theme.accentInk }]}>Send link</Text>
                </Pressable>
                <Pressable
                  onPress={() => void Clipboard.setStringAsync(shareUrl(saved.slug)).then(() => setCopied(true))}
                  accessibilityRole="button"
                  style={[styles.outline, { borderColor: theme.hairline }]}
                >
                  <Text style={label}>{copied ? "Copied" : "Copy link"}</Text>
                </Pressable>
              </>
            ) : null}
          </View>
        ) : (
          <>
            <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              <Text style={heading}>{draft.id ? "Edit shared version" : "Share these places"}</Text>
              <Text style={small}>Your map stays private. People only see the places you tick.</Text>
              <TextInput
                value={draft.title}
                onChangeText={(title) => setDraft((current) => ({ ...current, title }))}
                maxLength={SHARE_TITLE_LIMIT}
                placeholder="Name, such as Edinburgh: Vegan"
                placeholderTextColor={theme.muted}
                accessibilityLabel="Name"
                style={[styles.input, { borderColor: theme.hairline, color: theme.text }]}
              />
              <Switch label="Share" note={draft.isPublic ? "Anyone with the link can open it" : "Off: nobody else can open it"} on={draft.isPublic} onPress={() => setDraft((current) => ({ ...current, isPublic: !current.isPublic }))} />
              {draft.isPublic ? (
                <Switch label="Show in Discover" note="Other travellers can find it" on={draft.inDiscover} onPress={() => setDraft((current) => ({ ...current, inDiscover: !current.inDiscover }))} />
              ) : null}
              <Switch label="Include why I added each place" note="Never your personal notes or visits" on={draft.includeNotes} onPress={() => setDraft((current) => ({ ...current, includeNotes: !current.includeNotes }))} />
              <View style={styles.countRow}>
                <Text style={label}>
                  {draft.placeIds.length} of {places.length} places
                </Text>
                <Pressable
                  onPress={() => setDraft((current) => ({ ...current, placeIds: current.placeIds.length > 0 ? [] : places.map((place) => place.id) }))}
                  accessibilityRole="button"
                  style={styles.countAction}
                >
                  <Text style={[label, { color: theme.accent }]}>{draft.placeIds.length > 0 ? "Untick all" : "Tick all"}</Text>
                </Pressable>
              </View>
              {ordered.map((list) => {
                const inList = places.filter((place) => place.listId === list.id);
                if (inList.length === 0) return null;
                return (
                  <View key={list.id}>
                    <View style={styles.listRow}>
                      <StoredIcon value={list.emoji} size={18} />
                      <Text style={[label, { color: theme.muted }]}>{list.name}</Text>
                    </View>
                    {inList.map((place) => {
                      const on = chosen.has(place.id);
                      return (
                        <Pressable
                          key={place.id}
                          onPress={() => toggle(place.id)}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: on }}
                          accessibilityLabel={place.name}
                          style={styles.placeRow}
                        >
                          <View style={[styles.box, { borderColor: on ? theme.accent : theme.hairline, backgroundColor: on ? theme.accent : "transparent" }]}>
                            <Text style={{ color: theme.accentInk, fontSize: 14, fontWeight: "700" }}>{on ? "✓" : ""}</Text>
                          </View>
                          <Text style={[label, styles.flex, { opacity: on ? 1 : 0.6 }]}>{place.name}</Text>
                          {updatedAt && !on && place.createdAt > updatedAt ? <Text style={[small, { color: theme.accent }]}>Added since</Text> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                );
              })}
              {draft.id ? (
                <Pressable onPress={() => confirmDelete(draft.id!)} disabled={busy} accessibilityRole="button" style={styles.countAction}>
                  <Text style={[label, { color: theme.rose }]}>Delete this version</Text>
                </Pressable>
              ) : null}
            </ScrollView>
            <View style={[styles.footer, { borderTopColor: theme.hairline }]}>
              {error ? <Text style={{ color: theme.rose, fontSize: 14 }}>{error}</Text> : null}
              <Pressable
                onPress={save}
                disabled={!canSave}
                accessibilityRole="button"
                style={[styles.primary, { backgroundColor: theme.accent, opacity: canSave ? 1 : 0.5 }]}
              >
                <Text style={[label, { color: theme.accentInk }]}>{busy ? "Saving…" : draft.id || !draft.isPublic ? "Save" : "Create link"}</Text>
              </Pressable>
            </View>
          </>
        )}
      </ModalScreen>
    </AppModal>
  );
}

function Switch({ label, note, on, onPress }: { label: string; note: string; on: boolean; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={label} style={styles.switchRow}>
      <View style={styles.flex}>
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 15 }}>{label}</Text>
        <Text style={{ color: theme.muted, fontFamily: "System", fontSize: 13 }}>{note}</Text>
      </View>
      <View style={[styles.switch, { borderColor: on ? theme.accent : theme.hairline, backgroundColor: on ? theme.accent : "transparent" }]}>
        <Text style={{ color: on ? theme.accentInk : theme.muted, fontFamily: "PixelifySans_600SemiBold" }}>{on ? "On" : "Off"}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 16 },
  body: { paddingHorizontal: 16, paddingBottom: 24, gap: 10 },
  input: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, height: 48, fontFamily: "System", fontSize: 16 },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  switch: { minWidth: 52, height: 32, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  countRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  countAction: { minHeight: 44, justifyContent: "center" },
  listRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6 },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44 },
  box: { width: 24, height: 24, borderWidth: 2, borderRadius: 2, alignItems: "center", justifyContent: "center" },
  footer: { borderTopWidth: 2, padding: 16, gap: 8 },
  primary: { minHeight: 48, borderRadius: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  outline: { minHeight: 48, borderRadius: 2, borderWidth: 2, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
});
