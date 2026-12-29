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
import { AS_USUAL, COMING_THIS_TIME, toggleCompany, withCompany } from "@via-mx/shared/ai/via-mx-ask";
import { resolveIconKey } from "@via-mx/shared/icons/catalog";
import type { ClientMap } from "@via-mx/shared/domain/types";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { Platform, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import { AiBrandLogos } from "@/components/icons/AiBrandLogos";
import { IconTile } from "@/components/icons/ViaIcon";
import { ChoiceChips } from "@/components/profile/ChoiceChips";
import { fetchAiEvents } from "@/lib/web-api";
import { DictationInput } from "@/components/ui/DictationInput";
import { useRevealFocusedField } from "@/lib/use-reveal-focused-field";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDER_LABELS: Record<PreferredAi, string> = {
  claude: "Claude",
  chatgpt: "ChatGPT",
  grok: "Grok",
  gemini: "Gemini",
};

/** Downward fling at scroll offset zero (platform-specific velocity sign). */
function isPullDownFlingAtTop(velocityY: number): boolean {
  if (Platform.OS === "android") return velocityY > 0.35;
  return velocityY < -0.35;
}

export function AiHubSearchesPanel({
  map,
  launchTargetProvider,
  onLaunch: launch,
  onPullDownAtTop,
}: {
  map: ClientMap;
  /** AI tab last opened; searches launch here until the user switches tabs above. */
  launchTargetProvider: PreferredAi;
  /** `typed` marks the user's own words, which must not be copied onto places that others can see. */
  onLaunch: (prompt: string, summary: string, typed?: boolean) => void;
  /** Close the hub when the user flings down while scrolled to the top. */
  onPullDownAtTop?: () => void;
}) {
  const theme = useTheme();
  const [custom, setCustom] = useState("");
  const [coming, setComing] = useState<string[]>([AS_USUAL]);
  const onLaunch: typeof launch = (prompt, summary, typed) => launch(withCompany(prompt, coming), summary, typed);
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

  const pullArmedRef = useRef(false);
  const scrollAtTopRef = useRef(true);
  const touchStartPageYRef = useRef(0);

  const onScrollBeginDrag = useCallback(() => {
    pullArmedRef.current = scrollAtTopRef.current;
  }, []);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const { onScroll: trackOffset, reveal } = useRevealFocusedField(scrollRef);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    trackOffset(event);
    const y = event.nativeEvent.contentOffset.y;
    scrollAtTopRef.current = y <= 4;
    if (y > 4) pullArmedRef.current = false;
  }, [trackOffset]);

  const onScrollEndDrag = useCallback(
    (event: { nativeEvent: { contentOffset: { y: number }; velocity?: { y: number } } }) => {
      if (!onPullDownAtTop || !pullArmedRef.current) return;
      const y = event.nativeEvent.contentOffset.y;
      if (y > 4) return;
      const vy = event.nativeEvent.velocity?.y ?? 0;
      if (isPullDownFlingAtTop(vy)) {
        onPullDownAtTop();
      }
    },
    [onPullDownAtTop],
  );

  const onTouchStart = useCallback((event: { nativeEvent: { pageY: number } }) => {
    touchStartPageYRef.current = event.nativeEvent.pageY;
  }, []);

  const onTouchEnd = useCallback(
    (event: { nativeEvent: { pageY: number } }) => {
      if (!onPullDownAtTop || !scrollAtTopRef.current) return;
      const delta = event.nativeEvent.pageY - touchStartPageYRef.current;
      if (delta > 56) onPullDownAtTop();
    },
    [onPullDownAtTop],
  );

  return (
    <View style={styles.scrollWrap} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
    <ScrollView
      ref={scrollRef}
      style={styles.scroll}
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled
      overScrollMode="always"
      scrollEventThrottle={16}
      onScrollBeginDrag={onScrollBeginDrag}
      onScroll={onScroll}
      onScrollEndDrag={onScrollEndDrag}
    >
      <View style={styles.leadRow} accessibilityLiveRegion="polite">
        <Text style={[styles.lead, { color: theme.muted, fontFamily: "System", flex: 1 }]}>
          Sends a prefilled chat to {PROVIDER_LABELS[launchTargetProvider]}.
        </Text>
        <AiBrandLogos provider={launchTargetProvider} size={18} color={theme.text} />
      </View>
      <Text style={[styles.leadHint, { color: theme.muted, fontFamily: "System" }]}>
        Open the Claude, ChatGPT, or Grok tab above to change where searches go.
      </Text>
      <ChoiceChips
        label="Who's coming this time?"
        options={COMING_THIS_TIME}
        selected={coming}
        onToggle={(option) => setComing((current) => toggleCompany(current, option))}
      />
      <View style={styles.intentGrid}>
        {intents.map((item) => (
          <Pressable
            key={item.label}
            onPress={() => onLaunch(item.prompt, item.label)}
            style={[styles.intentTile, { borderColor: theme.hairline, backgroundColor: theme.map }]}
            accessibilityRole="button"
            accessibilityLabel={`Search: ${item.label}`}
          >
            <Text style={{ color: theme.text, fontFamily: "PixelifySans_700Bold", fontSize: 14 }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <Pressable
        onPress={() => onLaunch(influencer.prompt, influencer.label)}
        style={[styles.featureRow, { borderColor: theme.brand, backgroundColor: theme.map }]}
        accessibilityRole="button"
        accessibilityLabel={influencer.label}
      >
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_700Bold", fontSize: 16 }}>{influencer.label}</Text>
        <Text style={{ color: theme.muted, fontSize: 13, fontFamily: "System", marginTop: 4 }}>
          Local recommendations from TikTok, Instagram, YouTube, X & Reddit
        </Text>
      </Pressable>
      <DictationInput
        multiline
        value={custom}
        onChangeText={setCustom}
        onFocus={reveal}
        placeholder={`Ask about ${map.destination || map.title}`}
        placeholderTextColor={theme.muted}
        style={[styles.input, { color: theme.text, borderColor: theme.hairline, fontFamily: "System" }]}
      />
      <Pressable
        disabled={custom.trim().length === 0}
        onPress={() => {
          const prompt = customAsk(map, custom);
          // Trip history is visible to every member, so iPhone does not record typed questions.
          onLaunch(prompt, Platform.OS === "ios" ? "" : custom.trim().slice(0, 80) || "Custom ask", true);
          setCustom("");
        }}
        style={[styles.primary, { backgroundColor: theme.brand, opacity: custom.trim() ? 1 : 0.5 }]}
      >
        <Text style={{ color: "#fff", fontFamily: "PixelifySans_600SemiBold" }}>Launch</Text>
      </Pressable>
      {moreAsks.map((ask) => (
        <Pressable key={ask.label} onPress={() => onLaunch(ask.prompt, ask.label)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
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
              onPress={() => onLaunch(playbookPrompt({ slug: preset.slug, mapName: map.title }), preset.shortLabel)}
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
      <Pressable onPress={() => setHistoryOpen((v) => !v)} style={[styles.linkRow, { borderColor: theme.hairline }]}>
        <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>History</Text>
        <Text style={{ color: theme.muted, fontSize: 12 }}>{historyOpen ? "Hide" : "Show"}</Text>
      </Pressable>
      {historyOpen
        ? events.length === 0
          ? <Text style={{ color: theme.muted, fontFamily: "System" }}>No prompts launched yet on this map.</Text>
          : events.map((event) => (
              <View key={event.id} style={[styles.linkRow, { borderColor: theme.hairline }]}>
                <Text style={{ color: theme.text, fontFamily: "PixelifySans_600SemiBold" }}>{event.summary}</Text>
                <Text style={{ color: theme.muted, fontSize: 12 }}>{new Date(event.created_at).toLocaleString()}</Text>
              </View>
            ))
        : null}
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollWrap: { flex: 1 },
  scroll: { flex: 1 },
  body: { padding: 16, gap: 10, paddingBottom: 28 },
  leadRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  lead: { fontSize: 14, lineHeight: 20 },
  leadHint: { fontSize: 12, lineHeight: 17, marginTop: -4 },
  intentGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  intentTile: {
    width: "48%",
    flexGrow: 1,
    minWidth: "46%",
    borderWidth: 2,
    borderRadius: 2,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  featureRow: { borderWidth: 2, borderRadius: 2, padding: 14 },
  input: { borderWidth: 2, borderRadius: 2, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  primary: { borderRadius: 2, paddingVertical: 12, alignItems: "center" },
  linkRow: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
  presetRow: { flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
});