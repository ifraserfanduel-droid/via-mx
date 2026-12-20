import {
  customAsk,
  playbookPrompt,
  prefilledChatUrl,
  quickAsks,
  type AiEventJson,
  type PreferredAi,
} from "@via-mx/shared/ai/launch";
import type { ClientMap } from "@via-mx/shared/domain/types";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ViaIcon } from "@/components/icons/ViaIcon";
import { openAiInAppBrowser, PLATFORM_CONNECT_URL } from "@/lib/ai/in-app-browser";
import { AI_GUIDE_URL } from "@/lib/env-web";
import { fetchAiEvents, fetchTestRuns, startTestRun, type TestRunListItem } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDERS: { id: PreferredAi; label: string }[] = [
  { id: "claude", label: "Claude" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "grok", label: "Grok" },
];

type AskTab = "ask" | "test" | "history";

const PRESETS: { slug: string; shortLabel: string; description: string; icon: string }[] = [
  { slug: "michelin-spots", shortLabel: "Michelin & fine dining", description: "Celebrated tables worth planning around.", icon: "restaurant" },
  { slug: "local-gems", shortLabel: "Local gems", description: "Neighborhood favorites that feel discovered.", icon: "hidden-gem" },
  { slug: "bars-cocktails", shortLabel: "Bars & cocktails", description: "Great drinks and late-night energy.", icon: "cocktail-bar" },
  { slug: "museums-culture", shortLabel: "Museums & culture", description: "Galleries, exhibits, and slower afternoons.", icon: "museum" },
  { slug: "kid-friendly", shortLabel: "Kid-friendly", description: "Easier days with room to breathe.", icon: "kid-friendly" },
];

const DEFAULT_TEST_AREA = "Shoreditch, London";

export function AskAiSheet({
  visible,
  map,
  preferredAi,
  onClose,
  onRefresh,
}: {
  visible: boolean;
  map: ClientMap | null;
  preferredAi?: PreferredAi | null;
  onClose: () => void;
  onRefresh?: () => void;
}) {
  const theme = useTheme();
  const [provider, setProvider] = useState<PreferredAi>(preferredAi ?? "chatgpt");
  const [tab, setTab] = useState<AskTab>("ask");
  const [custom, setCustom] = useState("");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [events, setEvents] = useState<AiEventJson[]>([]);
  const [testRuns, setTestRuns] = useState<TestRunListItem[]>([]);
  const [testArea, setTestArea] = useState(DEFAULT_TEST_AREA);
  const [testBusy, setTestBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const asks = map ? quickAsks(map) : [];

  useEffect(() => {
    if (!visible || !map) return;
    let cancel = false;
    void fetchAiEvents(map.id)
      .then((body) => {
        if (!cancel) setEvents(body.events ?? []);
      })
      .catch(() => undefined);
    return () => {
      cancel = true;
    };
  }, [visible, map?.id]);

  useEffect(() => {
    if (!visible || tab !== "test") return;
    void fetchTestRuns()
      .then((body) => setTestRuns(body.runs ?? []))
      .catch(() => undefined);
  }, [visible, tab]);

  function close() {
    onClose();
    onRefresh?.();
  }

  async function launch(prompt: string) {
    await openAiInAppBrowser(prefilledChatUrl(provider, prompt));
  }

  async function runTest() {
    setTestBusy(true);
    setError(null);
    try {
      const body = await startTestRun(testArea.trim() || DEFAULT_TEST_AREA, provider);
      if (!body.prompt) {
        setError(body.error ?? "Could not start that test run.");
        return;
      }
      await launch(body.prompt);
      const list = await fetchTestRuns();
      setTestRuns(list.runs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test run failed.");
    } finally {
      setTestBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Lora_600SemiBold" }]}>Ask AI</Text>
          <Pressable onPress={close}>
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>Close</Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.row}>
            {PROVIDERS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => setProvider(item.id)}
                style={[styles.chip, { backgroundColor: provider === item.id ? theme.text : theme.map }]}
              >
                <Text style={{ color: provider === item.id ? "#fff" : theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.row}>
            {(
              [
                ["ask", "Ask"],
                ["test", "Test"],
                ["history", "History"],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => setTab(id)}
                style={[styles.tab, { borderBottomColor: tab === id ? theme.brand : "transparent" }]}
              >
                <Text style={{ color: tab === id ? theme.brand : theme.muted, fontFamily: "SourceSans3_600SemiBold" }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {error ? <Text style={{ color: theme.rose }}>{error}</Text> : null}

          {tab === "ask" ? (
            <>
              <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 15, lineHeight: 22 }}>
                Launch a prefilled chat in your assistant. Via-MX does not call an AI itself.
              </Text>
              {map ? (
                <>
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
                      void launch(customAsk(map, custom));
                      setCustom("");
                    }}
                    style={[styles.primary, { backgroundColor: theme.brand, opacity: custom.trim().length === 0 ? 0.5 : 1 }]}
                  >
                    <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Launch</Text>
                  </Pressable>
                  {asks.map((ask) => (
                    <Pressable key={ask.label} onPress={() => void launch(ask.prompt)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                      <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{ask.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable onPress={() => setPresetsOpen((v) => !v)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                    <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>Expert presets</Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>{presetsOpen ? "Hide" : "Show"}</Text>
                  </Pressable>
                  {presetsOpen
                    ? PRESETS.map((preset) => (
                        <Pressable
                          key={preset.slug}
                          onPress={() => void launch(playbookPrompt({ slug: preset.slug, mapName: map.title }))}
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
                </>
              ) : (
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>Open a map to ask about places on it.</Text>
              )}
            </>
          ) : null}

          {tab === "test" ? (
            <View style={{ gap: 10 }}>
              <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>
                Run a research test in your assistant and compare results later.
              </Text>
              <TextInput
                value={testArea}
                onChangeText={setTestArea}
                placeholder="Area to research"
                placeholderTextColor={theme.muted}
                style={[styles.input, { color: theme.text, borderColor: theme.hairline }]}
              />
              <Pressable
                disabled={testBusy}
                onPress={() => void runTest()}
                style={[styles.primary, { backgroundColor: theme.brand, opacity: testBusy ? 0.5 : 1 }]}
              >
                <Text style={{ color: "#fff", fontFamily: "SourceSans3_600SemiBold" }}>Start test run</Text>
              </Pressable>
              {testBusy ? <ActivityIndicator color={theme.brand} /> : null}
              {testRuns.slice(0, 5).map((run) => (
                <View key={run.id} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                  <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{run.label}</Text>
                  <Text style={{ color: theme.muted, fontSize: 12 }}>{run.status}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {tab === "history" ? (
            <View style={{ gap: 8 }}>
              {events.length === 0 ? (
                <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>No prompts launched yet on this map.</Text>
              ) : (
                events.map((event) => (
                  <View key={event.id} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                    <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{event.summary}</Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>{new Date(event.created_at).toLocaleString()}</Text>
                  </View>
                ))
              )}
            </View>
          ) : null}

          <Pressable onPress={() => void openAiInAppBrowser(PLATFORM_CONNECT_URL[provider])} style={[styles.linkRow, { borderColor: theme.hairline }]}>
            <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold" }}>Connect {PROVIDERS.find((item) => item.id === provider)?.label}</Text>
          </Pressable>
          <Pressable onPress={() => void openAiInAppBrowser(AI_GUIDE_URL)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
            <Text style={{ color: theme.brand, fontFamily: "SourceSans3_600SemiBold" }}>Open AI setup guide</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 22 },
  body: { padding: 16, gap: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  tab: { borderBottomWidth: 2, paddingVertical: 6, paddingHorizontal: 4 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  primary: { alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  linkRow: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 4 },
  presetRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", borderWidth: 1, borderRadius: 12, padding: 12 },
});