import { customAsk, prefilledChatUrl, quickAsks, type PreferredAi } from "@via-mx/shared/ai/launch";
import type { ClientMap } from "@via-mx/shared/domain/types";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { openAiInAppBrowser, PLATFORM_CONNECT_URL } from "@/lib/ai/in-app-browser";
import { AI_GUIDE_URL } from "@/lib/env-web";
import { useTheme } from "@/providers/ThemeProvider";

const PROVIDERS: { id: PreferredAi; label: string }[] = [
  { id: "claude", label: "Claude" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "grok", label: "Grok" },
];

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
  const [custom, setCustom] = useState("");
  const asks = map ? quickAsks(map) : [];

  function close() {
    onClose();
    onRefresh?.();
  }

  async function launch(prompt: string) {
    await openAiInAppBrowser(prefilledChatUrl(provider, prompt));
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
          <Text style={{ color: theme.text, fontFamily: "SourceSans3_400Regular", fontSize: 15, lineHeight: 22 }}>
            Launch a prefilled chat in your assistant. Via-MX does not call an AI itself.
          </Text>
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
                <Pressable
                  key={ask.label}
                  onPress={() => void launch(ask.prompt)}
                  style={[styles.linkRow, { borderColor: theme.hairline }]}
                >
                  <Text style={{ color: theme.text, fontFamily: "SourceSans3_600SemiBold" }}>{ask.label}</Text>
                </Pressable>
              ))}
            </>
          ) : (
            <Text style={{ color: theme.muted, fontFamily: "SourceSans3_400Regular" }}>Open a map to ask about places on it.</Text>
          )}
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
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  primary: { alignSelf: "flex-start", borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10 },
  linkRow: { borderWidth: 1, borderRadius: 12, padding: 14 },
});
