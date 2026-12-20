import { MOBILE_EXPERT_PRESETS } from "@via-mx/shared/ai/expert-presets";
import {
  customAsk,
  localInfluencersAsk,
  playbookPrompt,
  primaryIntentSearches,
  quickAsks,
  type AiEventJson,
  type PreferredAi,
} from "@via-mx/shared/ai/launch";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import type { ClientMap } from "@via-mx/shared/domain/types";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { fetchAiEvents } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDERS: { id: PreferredAi; label: string }[] = [
  { id: "claude", label: "Claude" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "grok", label: "Grok" },
];

export function AiHubSearchesPanel({
  map,
  provider,
  onProviderChange,
  onLaunch,
}: {
  map: ClientMap;
  provider: PreferredAi;
  onProviderChange: (provider: PreferredAi) => void;
  onLaunch: (prompt: string, summary: string) => void;
}) {
  const theme = useTheme();
  const [custom, setCustom] = useState("");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [events, setEvents] = useState<AiEventJson[]>([]);

  useEffect(() => {
    let cancel = false;
    void fetchAiEvents(map.id)
      .then((body) => {
        if (!cancel) setEvents(body.events ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [map.id]);

  const intents = primaryIntentSearches(map);
  const moreAsks = quickAsks(map);
  const influencer = localInfluencersAsk(map);

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Text style={[styles.lead, { color: theme.muted, fontFamily: "SourceSans3_400Regular" }]}>
        Sends a prefilled chat to the AI you pick ({PROVIDERS.find((p) => p.id === provider)?.label}).
      </Text>
      <View style={styles.row}>
        {PROVIDERS.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => onProviderChange(item.id)}
            style={[styles.chip, { backgroundColor: provider === item.id ? theme.text : theme.map }]}
          >
            <Text style={{ color: provider === item.id ? "#fff" : theme.text, fontFamily: "SourceSans3_600SemiBold" }}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.intentGrid}>
        {intents.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => onLaunch(item.prompt, item.label)}
            style={[styles.intentTile, { borderColor: theme.hairline, backgroundColor: theme.map }]}
            accessibilityRole="button"
            accessibilityLabel={`Search: ${item.label}`}
          >
            <Text style={{ color: theme.text, fontFamily: "SourceSans3_700Bold", fontSize: 14 }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() => onLaunch(influencer.prompt, influencer.label)}
        style={[styles.featureRow, { borderColor: theme.brand, backgroundColor: theme.map }]}
        accessibilityRole="button"
        accessibilityLabel={influencer.label}
      >
        <Text style={{ color: theme.text, fontFamily: "SourceSans3_700Bold", fontSize: 16 }}>{influencer.label}</Text>
        <Text style={{ color: theme.muted, fontSize: 13, fontFamily: "SourceSans3_400Regular", marginTop: 4 }}>
          Local recommendations from TikTok, Instagram, YouTube, X & Reddit
        </Text>
      </Pressable>
      <TextInput
        value={custom}
        onChangeText={setCustom}
        placeholder={`Ask about ${map.destination || map.title}`}
        placeholderTextColor={theme.muted}
        style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "SourceSans3_400Regular" }]}
      />
      <Pressable
        disabled={custom.trim().length === 0}
        onPress={() => {
          const prompt = customAsk(map, custom);
          onLaunch(prompt, custom.trim().slice(0, 80) || "Custom ask");
          setCustom("");
        }}
        style={[styles.primary, { backgroundColor: theme.brand, opacity: custom.trim() ? 1 : 0.5 }]}
      >
        <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Launch</Text>
      </Pressable>
      {moreAsks.map((ask) => (
        <Pressable key={ask.label} onPress={() => onLaunch(ask.prompt, ask.label)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
          <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{ask.label}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => setPresetsOpen((v) => !v)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
        <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>Expert presets</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>{presetsOpen ? "Hide" : "Show"}</Text>
      </Pressable>
      {presetsOpen
        ? MOBILE_EXPERT_PRESETS.map((preset) => (
            <Pressable
              key={preset.slug}
              onPress={() => onLaunch(playbookPrompt({ slug: preset.slug, mapName: map.title }), preset.shortLabel)}
              style={[styles.presetRow, { borderColor: theme.hairline }]}
            >
              <ViaIcon name={resolveIconKey(preset.icon)} size={22} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{preset.shortLabel}</Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>{preset.description}</Text>
              </View>
            </Pressable>
          ))
        : null}
      <Pressable onPress={() => setHistoryOpen((v) => !v)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
        <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>History</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>{historyOpen ? "Hide" : "Show"}</Text>
      </Pressable>
      {historyOpen
        ? events.length === 0
          ? <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>No prompts launched yet on this map.</Text>
          : events.map((event) => (
              <View key={event.id} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{event.summary}</Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>{new Date(event.created_at).toLocaleString()}</Text>
              </View>
            ))
        : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  body: { padding: 16, gap: 10, paddingBottom: 28 },
  lead: { fontSize: 14, lineHeight: 20 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  intentGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  intentTile: {
    width: "48%",
    flexGrow: 1,
    minWidth: "46%",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  featureRow: { borderWidth: 1, borderRadius: 12, padding: 14 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  primary: { borderRadius: 10, paddingVertical: 12, alignItems: "center" },
  linkRow: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
  presetRow: { flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
});