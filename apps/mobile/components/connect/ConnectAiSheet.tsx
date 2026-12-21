import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { AppModal } from "@/components/ui/AppModal";
import { SafeAreaView } from "react-native-safe-area-context";

import { openAiInAppBrowser } from "@/lib/ai/in-app-browser";
import { AI_GUIDE_URL, MCP_URL } from "@/lib/env-web";
import { CloseHitTarget } from "@/components/ui/CloseHitTarget";
import { useTheme } from "@/providers/ThemeProvider";

export function ConnectAiSheet({
  visible,
  onClose,
  onRefresh,
}: {
  visible: boolean;
  onClose: () => void;
  onRefresh?: () => void;
}) {
  const theme = useTheme();

  function close() {
    onClose();
    onRefresh?.();
  }

  return (
    <AppModal visible={visible} animationType="slide" presentationStyle="pageSheet" onClose={close}>
      <SafeAreaView style={[styles.root, { backgroundColor: theme.bg }]}>
        <View style={[styles.header, { borderBottomColor: theme.hairline }]}>
          <Text style={[styles.title, { color: theme.text, fontFamily: "Silkscreen_700Bold" }]}>Connect your AI</Text>
          <CloseHitTarget onPress={close} textStyle={{ color: theme.muted, fontFamily: "PixelifySans_400Regular", fontSize: 16 }} />
        </View>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={{ color: theme.text, fontFamily: "PixelifySans_400Regular", fontSize: 15, lineHeight: 22 }}>
            Via-MX does not include an in-app chat. Connect Claude, ChatGPT, or Grok to the Via-MX MCP server, then plan trips and add places from your assistant.
          </Text>
          <Pressable
            onPress={() => void openAiInAppBrowser(AI_GUIDE_URL)}
            style={[styles.linkRow, { borderColor: theme.hairline }]}
            accessibilityRole="link"
          >
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>Open AI setup guide</Text>
          </Pressable>
          <Pressable
            onPress={() => void openAiInAppBrowser(MCP_URL)}
            style={[styles.linkRow, { borderColor: theme.hairline }]}
            accessibilityRole="link"
          >
            <Text style={{ color: theme.accent, fontFamily: "PixelifySans_600SemiBold" }}>MCP server URL</Text>
            <Text style={{ color: theme.muted, fontSize: 12, marginTop: 4 }} numberOfLines={2}>
              {MCP_URL}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </AppModal>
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
  body: { padding: 16, gap: 16 },
  linkRow: { borderWidth: 2, borderRadius: 2, padding: 14 },
});
