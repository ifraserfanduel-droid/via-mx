import { MOBILE_EXPERT_PRESETS } from "@via-mx/shared/ai/expert-presets";
import {
  customAsk,
  playbookPrompt,
  prefilledChatUrl,
  primaryIntentSearches,
  quickAsks,
  localInfluencersAsk,
  type AiEventJson,
  PREFERRED_AIS,
  type PreferredAi,
} from "@via-mx/shared/ai/launch";
import type { ClientMap } from "@via-mx/shared/domain/types";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import BottomSheet, { BottomSheetScrollView, BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { providerHomeUrl } from "@via-mx/shared/ai/conversation-url";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { AppModal } from "@/components/ui/AppModal";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconTile } from "@/components/icons/ViaIcon";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { confirmAiSharing } from "@/lib/ai/ai-consent";
import { openAiInAppBrowser, PLATFORM_CONNECT_URL } from "@/lib/ai/in-app-browser";
import { buildSecureStoreKey } from "@/lib/ai/secure-store-key";
import { AI_GUIDE_URL } from "@/lib/env-web";
import { fetchAiEvents, postAiPromptLaunch } from "@/lib/web-api";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDER_LABELS: Record<PreferredAi, string> = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  grok: "Grok",
  gemini: "Gemini",
};
const PROVIDERS: { id: PreferredAi; label: string }[] = PREFERRED_AIS.map((id) => ({
  id,
  label: PROVIDER_LABELS[id],
}));

type AskTab = "ask" | "history";

export function AskAiSheet({
  visible,
  map,
  preferredAi,
  pending,
  onClose,
  onRefresh,
  onPreferredAi,
}: {
  visible: boolean;
  map: ClientMap | null;
  preferredAi?: PreferredAi | null;
  /** A question picked elsewhere, waiting for the user to choose an assistant. */
  pending?: { prompt: string; summary: string } | null;
  onClose: () => void;
  onRefresh?: () => void;
  onPreferredAi?: (provider: PreferredAi) => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [provider, setProvider] = useState<PreferredAi | null>(preferredAi ?? null);
  const [tab, setTab] = useState<AskTab>("ask");
  const [custom, setCustom] = useState("");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [events, setEvents] = useState<AiEventJson[]>([]);
  const asks = map
    ? [localInfluencersAsk(map), ...primaryIntentSearches(map), ...quickAsks(map)]
    : [];

  useEffect(() => {
    if (!preferredAi) return;
    const t = setTimeout(() => setProvider(preferredAi), 0);
    return () => clearTimeout(t);
  }, [preferredAi]);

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

  function close() {
    onClose();
    if (onRefresh) queueMicrotask(() => onRefresh());
  }

  async function choose(next: PreferredAi) {
    setProvider(next);
    onPreferredAi?.(next);
    const key = buildSecureStoreKey("viamx", "ai-signup", next);
    if ((await SecureStore.getItemAsync(key).catch(() => null)) === "yes") return;
    await openAiInAppBrowser(providerHomeUrl(next));
    await SecureStore.setItemAsync(key, "yes").catch(() => undefined);
  }

  /** Pass no summary for a typed question: history is visible to everyone on the trip. */
  async function launch(prompt: string, summary?: string) {
    if (!provider || !map || !(await confirmAiSharing(provider))) return;
    if (summary) void postAiPromptLaunch(map.id, { provider, prompt_text: prompt, summary }).catch(() => undefined);
    await openAiInAppBrowser(prefilledChatUrl(provider, prompt));
  }

  return (
    <AppModal visible={visible} transparent animationType="fade" onClose={close}>
      <GestureHandlerRootView style={styles.root}>
        <Pressable style={styles.backdrop} accessibilityLabel="Close Ask AI" onPress={close} />
        <BottomSheet
          snapPoints={[Math.round(windowHeight * 0.75), Math.round(windowHeight * 0.92)]}
          enableDynamicSizing={false}
          enablePanDownToClose
          keyboardBlurBehavior="restore"
          onClose={close}
          backgroundStyle={{ backgroundColor: theme.bg }}
          handleIndicatorStyle={{ backgroundColor: theme.hairline }}
        >
        <View style={[styles.header, { borderBottomColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Ask AI</Text>
          <CloseHitTarget
            onPress={close}
            textStyle={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 16 }}
          />
        </View>
        <BottomSheetScrollView
          contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold", fontSize: 16 }}>Choose your AI</Text>
          <View style={styles.row}>
            {PROVIDERS.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => void choose(item.id)}
                accessibilityState={{ selected: provider === item.id }}
                style={[styles.chip, { backgroundColor: provider === item.id ? theme.accent : theme.map }]}
              >
                <Text style={{ color: provider === item.id ? theme.accentInk : theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.row}>
            {(
              [
                ["ask", "Ask"],
                ["history", "History"],
              ] as const
            ).map(([id, label]) => (
              <Pressable
                key={id}
                onPress={() => setTab(id)}
                style={[styles.tab, { borderBottomColor: tab === id ? theme.accent : "transparent" }]}
              >
                <Text style={{ color: tab === id ? theme.accent : theme.muted, fontFamily: "PixelifySans_600SemiBold" }}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {!provider ? (
            <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 15, lineHeight: 22 }}>
              Pick the assistant you want to use. You can sign up or sign in next.
            </Text>
          ) : null}

          {provider && pending ? (
            <Pressable onPress={() => void launch(pending.prompt, pending.summary)} style={[styles.primary, { backgroundColor: theme.brand }]}>
              <Text style={{ color: "#fff", fontFamily: "PixelifySans_600SemiBold" }}>Send: {pending.summary}</Text>
            </Pressable>
          ) : null}

          {provider && tab === "ask" ? (
            <>
              <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 15, lineHeight: 22 }}>
                Opens a prefilled chat in your assistant. Via-MX does not call an AI itself.
              </Text>
              {map ? (
                <>
                  <BottomSheetTextInput
                    value={custom}
                    onChangeText={setCustom}
                    placeholder={`Ask about ${map.destination || map.title}`}
                    placeholderTextColor={theme.muted}
                    style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "PixelifySans_400Regular" }]}
                  />
                  <Pressable
                    disabled={custom.trim().length === 0}
                    onPress={() => {
                      void launch(customAsk(map, custom));
                      setCustom("");
                    }}
                    style={[styles.primary, { backgroundColor: theme.brand, opacity: custom.trim().length === 0 ? 0.5 : 1 }]}
                  >
                    <Text style={{ color: "#fff", fontFamily: "PixelifySans_600SemiBold" }}>Launch</Text>
                  </Pressable>
                  {asks.map((ask) => (
                    <Pressable key={ask.label} onPress={() => void launch(ask.prompt, ask.label)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                      <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{ask.label}</Text>
                    </Pressable>
                  ))}
                  <Pressable onPress={() => setPresetsOpen((v) => !v)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                    <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>Expert presets</Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>{presetsOpen ? "Hide" : "Show"}</Text>
                  </Pressable>
                  {presetsOpen
                    ? MOBILE_EXPERT_PRESETS.map((preset) => (
                        <Pressable
                          key={preset.slug}
                          onPress={() => void launch(playbookPrompt({ slug: preset.slug, mapName: map.title }), preset.shortLabel)}
                          style={[styles.presetRow, { borderColor: theme.hairline }]}
                        >
                          <IconTile name={resolveIconKey(preset.icon)} size={22} />
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{preset.shortLabel}</Text>
                            <Text style={{ color: theme.muted, fontSize: 12 }}>{preset.description}</Text>
                          </View>
                        </Pressable>
                      ))
                    : null}
                </>
              ) : (
                <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular" }}>Open a map to ask about places on it.</Text>
              )}
            </>
          ) : null}

          {tab === "history" ? (
            <View style={{ gap: 8 }}>
              {events.length === 0 ? (
                <Text style={{ color: theme.muted, fontFamily: "PixelifySans_400Regular" }}>No prompts launched yet on this map.</Text>
              ) : (
                events.map((event) => (
                  <View key={event.id} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                    <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{event.summary}</Text>
                    <Text style={{ color: theme.muted, fontSize: 12 }}>{new Date(event.created_at).toLocaleString()}</Text>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {provider ? (
            <>
              <Pressable onPress={() => void openAiInAppBrowser(providerHomeUrl(provider))} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Sign up or sign in to {PROVIDER_LABELS[provider]}</Text>
              </Pressable>
              <Pressable onPress={() => void openAiInAppBrowser(PLATFORM_CONNECT_URL[provider])} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Connect {PROVIDER_LABELS[provider]}</Text>
              </Pressable>
            </>
          ) : null}
          <Pressable onPress={() => void openAiInAppBrowser(AI_GUIDE_URL)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Open AI setup guide</Text>
          </Pressable>
        </BottomSheetScrollView>
        </BottomSheet>
      </GestureHandlerRootView>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(15, 23, 42, 0.45)" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  title: { fontSize: 22, flex: 1 },
  body: { padding: 16, gap: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { borderRadius: 2, paddingHorizontal: 12, paddingVertical: 8 },
  tab: { borderBottomWidth: 2, paddingVertical: 6, paddingHorizontal: 4 },
  input: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  primary: { alignSelf: "flex-start", borderRadius: 2, paddingHorizontal: 16, paddingVertical: 10 },
  linkRow: { borderWidth: 2, borderRadius: 2, padding: 14, gap: 4 },
  presetRow: { flexDirection: "row", gap: 10, alignItems: "flex-start", borderWidth: 2, borderRadius: 2, padding: 12 },
});